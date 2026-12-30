import json
import os
import time
import tempfile
import redis
import requests
import boto3
from botocore.client import Config

from audio_pipeline import IELTSAudioAnalyzer
from deepseek_grader import call_deepseek_ielts_grader

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
QUEUE_NAME = "speaking_jobs_queue"
DLQ_NAME = "speaking_jobs_dead_letter"
WORD_CHECK_QUEUE = "word_check_queue"
IPA_TEXT_QUEUE = "ipa_text_queue"

S3_ENDPOINT = os.environ.get("S3_ENDPOINT_URL", "http://localhost:9000")
S3_ACCESS_KEY = os.environ.get("S3_ACCESS_KEY", "minioadmin")
S3_SECRET_KEY = os.environ.get("S3_SECRET_KEY", "minioadmin123")
S3_BUCKET = os.environ.get("S3_BUCKET_NAME", "ielts-speaking-audio")

BACKEND_CALLBACK_BASE_URL = os.environ.get("BACKEND_CALLBACK_BASE_URL", "http://localhost:8080")
INTERNAL_API_KEY = os.environ.get("INTERNAL_API_KEY", "")

# Note: redis-py >= 8 defaults socket_timeout to 5s, which makes a blocking
# BRPOP(timeout=0) raise TimeoutError after 5 seconds. We disable the socket
# timeout for blocking reads and still loop with a finite poll timeout below.
redis_client = redis.Redis.from_url(
    REDIS_URL,
    decode_responses=True,
    socket_timeout=None,
    socket_connect_timeout=5,
)

s3_client = boto3.client(
    "s3",
    endpoint_url=S3_ENDPOINT,
    aws_access_key_id=S3_ACCESS_KEY,
    aws_secret_access_key=S3_SECRET_KEY,
    config=Config(signature_version="s3v4"),
    region_name="us-east-1"
)

analyzer = IELTSAudioAnalyzer(
    whisper_model_name=os.environ.get("WHISPER_MODEL", "small.en"),
    device=os.environ.get("DEVICE", "cpu"),
    compute_type=os.environ.get("COMPUTE_TYPE", "int8")
)


def update_job_status(job_id: str, status: str, payload: dict | None = None, error: str | None = None):
    record = {
        "job_id": job_id,
        "status": status,
        "updated_at": int(time.time()),
        "result": payload,
        "error": error
    }
    redis_client.setex(f"job_status:{job_id}", 86400, json.dumps(record, ensure_ascii=False))
    redis_client.publish(f"job_events:{job_id}", json.dumps({"job_id": job_id, "status": status}))


def notify_backend_callback(job_id: str, status: str, result: dict | None = None, error: str | None = None):
    if not INTERNAL_API_KEY:
        print("[Callback] INTERNAL_API_KEY is not configured; skipping backend callback.")
        return
    url = f"{BACKEND_CALLBACK_BASE_URL.rstrip('/')}/api/v1/internal/submissions/{job_id}/callback"
    payload = {"status": status, "result": result, "error": error}
    if result and isinstance(result.get("grading"), dict):
        scores = result["grading"].get("scores")
        if isinstance(scores, dict) and "overall" in scores:
            payload["overall_band"] = scores["overall"]
    try:
        response = requests.post(
            url,
            json=payload,
            headers={"X-Internal-Api-Key": INTERNAL_API_KEY},
            timeout=15
        )
        if response.status_code >= 300:
            print(f"[Callback] Backend returned {response.status_code} for job {job_id}")
    except Exception as e:
        print(f"[Callback] Failed to notify backend for job {job_id}: {e}")


def process_single_job(job_data: dict):
    job_id = job_data["job_id"]
    s3_key = job_data["s3_key"]
    temp_audio_path = None

    try:
        update_job_status(job_id, "PROCESSING_AUDIO")
        notify_backend_callback(job_id, "PROCESSING_AUDIO")

        ext = os.path.splitext(s3_key)[1] or ".mp3"
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            temp_audio_path = tmp.name

        s3_client.download_file(S3_BUCKET, s3_key, temp_audio_path)

        deepseek_input = analyzer.process_audio(
            audio_path=temp_audio_path,
            ielts_part=job_data["ielts_part"],
            question=job_data["question"]
        )

        update_job_status(job_id, "GRADING_LLM")
        notify_backend_callback(job_id, "GRADING_LLM")

        llm_feedback = call_deepseek_ielts_grader(
            ielts_part=job_data["ielts_part"],
            question=job_data["question"],
            audio_analysis={
                "metrics": deepseek_input["audio_metrics"],
                "mispronounced_words": deepseek_input["audio_metrics"]["mispronounced_words"],
                "transcript": deepseek_input["transcript"]
            }
        )

        final_output = {
            "grading": llm_feedback,
            "acoustic_details": {
                "transcript": deepseek_input["transcript"],
                "metrics": deepseek_input["audio_metrics"]
            }
        }

        update_job_status(job_id, "COMPLETED", payload=final_output)
        notify_backend_callback(job_id, "COMPLETED", result=final_output)
        print(f"[SUCCESS] Finished grading job {job_id}")

    except Exception as e:
        print(f"[ERROR] Failed to process job {job_id}: {e}")
        update_job_status(job_id, "FAILED", error=str(e))
        notify_backend_callback(job_id, "FAILED", error=str(e))
        job_data["error_reason"] = str(e)
        redis_client.lpush(DLQ_NAME, json.dumps(job_data, ensure_ascii=False))

    finally:
        if temp_audio_path and os.path.exists(temp_audio_path):
            os.remove(temp_audio_path)


def process_word_check(word_data: dict):
    """Score a short single-word recording sent inline (base64) in the job.

    The audio is transient: it is written to a temp file only for the duration
    of scoring and removed immediately afterwards (never stored in S3).
    """
    check_id = word_data["check_id"]
    word = word_data["word"]
    temp_audio_path = None
    try:
        import base64
        audio_bytes = base64.b64decode(word_data["audio_base64"])
        content_type = word_data.get("content_type") or "audio/webm"
        ext = ".webm"
        if "wav" in content_type:
            ext = ".wav"
        elif "mpeg" in content_type or "mp3" in content_type:
            ext = ".mp3"
        elif "ogg" in content_type:
            ext = ".ogg"
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(audio_bytes)
            temp_audio_path = tmp.name
        audio = analyzer.load_audio_array(temp_audio_path)
        result = analyzer.score_word(word, audio)
        redis_client.setex(
            f"word_check_result:{check_id}", 600,
            json.dumps({"status": "COMPLETED", "result": result}, ensure_ascii=False),
        )
    except Exception as e:
        print(f"[WordCheck] Failed for {check_id}: {e}")
        redis_client.setex(
            f"word_check_result:{check_id}", 600,
            json.dumps({"status": "FAILED", "error": "Could not analyse the recording."}, ensure_ascii=False),
        )
    finally:
        if temp_audio_path and os.path.exists(temp_audio_path):
            os.remove(temp_audio_path)


def phones_to_ipa_text(phones: list[str]) -> str:
    """Convert ARPAbet phones from g2p_en into an IPA string.

    Space tokens emitted by g2p_en are kept so multi-word phrases stay
    readable (e.g. "/aɪ faɪnd ɪt/").
    """
    try:
        from audio_pipeline import phones_to_ipa
        return phones_to_ipa(list(phones))
    except Exception:
        return ""


def process_ipa_text(data: dict):
    """Compute IPA for arbitrary English text (used by the vocab notebook)."""
    req_id = data.get("id")
    text = (data.get("text") or "").strip()
    try:
        g2p = analyzer.g2p
        phones = g2p(text)
        ipa = phones_to_ipa_text(phones)
        redis_client.setex(
            f"ipa_text_result:{req_id}", 600,
            json.dumps({"status": "COMPLETED", "ipa": ipa}, ensure_ascii=False),
        )
    except Exception as e:
        print(f"[IPA] Failed for {text!r}: {e}")
        redis_client.setex(
            f"ipa_text_result:{req_id}", 600,
            json.dumps({"status": "FAILED"}, ensure_ascii=False),
        )


def start_worker():
    print(f"[Worker] Listening on queue '{QUEUE_NAME}', '{WORD_CHECK_QUEUE}' and '{IPA_TEXT_QUEUE}'...")
    while True:
        # Word-pronunciation checks are fast: drain them first.
        try:
            word_item = redis_client.rpop(WORD_CHECK_QUEUE)
        except Exception as e:
            print(f"[Worker] Redis error while checking word queue: {e}")
            word_item = None
        if word_item:
            try:
                process_word_check(json.loads(word_item))
            except Exception as e:
                print(f"[Worker] Failed to handle word check: {e}")
            continue
        try:
            ipa_item = redis_client.rpop(IPA_TEXT_QUEUE)
        except Exception:
            ipa_item = None
        if ipa_item:
            try:
                process_ipa_text(json.loads(ipa_item))
            except Exception as e:
                print(f"[Worker] Failed to handle IPA text: {e}")
            continue
        try:
            item = redis_client.brpop(QUEUE_NAME, timeout=5)
        except Exception as e:
            print(f"[Worker] Redis error while waiting for jobs: {e}")
            time.sleep(2)
            continue
        if item:
            _, raw_message = item
            try:
                process_single_job(json.loads(raw_message))
            except Exception as e:
                print(f"[Worker] Failed to handle queue message: {e}")


if __name__ == "__main__":
    start_worker()

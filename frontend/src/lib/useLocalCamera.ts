import { useCallback, useEffect, useRef, useState } from "react";

export type LocalCameraStatus = "off" | "requesting" | "on" | "error";
export type CameraFacing = "user" | "environment";

function cameraErrorMessage(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Không thể bật camera. Hãy cấp quyền camera trong trình duyệt rồi thử lại.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "Không tìm thấy camera trên thiết bị này.";
  }
  return "Không thể bật camera. Vui lòng thử lại.";
}

/**
 * Local-only self-view for the roleplay call. The stream is attached to a
 * <video> element and never leaves this browser tab; no frames are uploaded.
 * Camera permission is only requested after an explicit user action.
 */
export function useLocalCamera() {
  const [status, setStatus] = useState<LocalCameraStatus>("off");
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<CameraFacing>("user");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef(0);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stop = useCallback(() => {
    requestRef.current += 1;
    stopStream();
    setStatus("off");
    setError(null);
  }, [stopStream]);

  const start = useCallback(
    async (mode: CameraFacing = facingMode) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setStatus("error");
        setError("Thiết bị này không hỗ trợ camera.");
        return;
      }

      const request = requestRef.current + 1;
      requestRef.current = request;
      setStatus("requesting");
      setError(null);
      stopStream();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode } },
          audio: false,
        });
        if (request !== requestRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setFacingMode(mode);
        setStatus("on");
      } catch (caught) {
        if (request !== requestRef.current) return;
        setStatus("error");
        setError(cameraErrorMessage(caught));
      }
    },
    [facingMode, stopStream]
  );

  const toggle = useCallback(() => {
    if (status === "on" || status === "requesting") {
      stop();
    } else {
      void start();
    }
  }, [start, status, stop]);

  const switchCamera = useCallback(() => {
    if (status !== "on") return;
    void start(facingMode === "user" ? "environment" : "user");
  }, [facingMode, start, status]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);
  }, [status]);

  useEffect(
    () => () => {
      requestRef.current += 1;
      stopStream();
    },
    [stopStream]
  );

  return {
    status,
    error,
    facingMode,
    videoRef,
    start,
    stop,
    toggle,
    switchCamera,
  };
}

export type LocalCamera = ReturnType<typeof useLocalCamera>;

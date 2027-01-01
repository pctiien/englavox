-- H1b: deleting a voice recording removes the S3 object but keeps the speaking submission,
-- grade and feedback. The audio reference is cleared to NULL; existing rows stay unchanged.
ALTER TABLE speaking_submissions
    ALTER COLUMN audio_storage_key DROP NOT NULL;

DELETE FROM viewers WHERE deleted_at IS NOT NULL;

ALTER TABLE viewers DROP COLUMN deleted_at;

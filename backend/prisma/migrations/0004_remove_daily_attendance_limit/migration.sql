-- Drop daily attendance uniqueness so users can clock in/out multiple sessions per day
DROP INDEX IF EXISTS "AttendanceRecord_userId_dateKey_key";

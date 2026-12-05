#!/bin/sh
# Usage: run against an EMPTY throwaway Postgres database (never the real Supabase project):
#   sh tests/run_db_test.sh "postgresql://user@localhost/throwaway"
# Some statements are meant to fail; they are announced with "expect error".
cd "$(dirname "$0")/.." && cat tests/mock.sql db/setup.sql private/existing-entries.sql private/existing-entries.sql tests/rls.sql | psql "$1" -q

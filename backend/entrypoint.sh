#!/bin/sh
set -e

echo "Waiting for PostgreSQL..."
python << END
import sys
import time
import psycopg2

max_retries = 30
retry_count = 0

while retry_count < max_retries:
    try:
        conn = psycopg2.connect(
            dbname="ptt_db",
            user="ptt_user",
            password="ptt_password",
            host="db",
            port="5432"
        )
        conn.close()
        print("PostgreSQL is ready!")
        sys.exit(0)
    except psycopg2.OperationalError:
        retry_count += 1
        print(f"PostgreSQL not ready yet... ({retry_count}/{max_retries})")
        time.sleep(1)

print("Could not connect to PostgreSQL")
sys.exit(1)
END

echo "Running migrations..."
python manage.py migrate --noinput

echo "Collecting static files..."
python manage.py collectstatic --noinput

echo "Starting application..."
exec "$@"

"""Dev/e2e only: stands in for Celery beat (api.run_dispatch_cycle every 15s) when no worker is running.

  SQLITE_PATH=/tmp/rydnow-app-live.sqlite3 python manage.py shell -c "exec(open('../rydnow-app/e2e/dispatch_loop.py').read())"
"""
import time

from api.models import Booking

end = time.time() + 1800
while time.time() < end:
    try:
        Booking.run_dispatch_cycle()
    except Exception as exc:  # keep looping; the test asserts on behaviour
        print("dispatch cycle error:", exc)
    time.sleep(4)

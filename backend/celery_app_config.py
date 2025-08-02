"""
celery_app_config.py

DESCRIPTION:
-------------
This file sets up your Celery application with Redis broker + backend.

Includes:
✅ `schedule_dms_from_db` → runs every minute.
✅ `check_replies_inbox` → runs every 30 minutes.
"""

from celery import Celery

# -----------------------------------------------
# Create Celery app
# -----------------------------------------------
celery_app = Celery(
    'igdm_tasks',
    broker='redis://localhost:6379/0',
    backend='redis://localhost:6379/0',
    include=['dm_tasks']  # Make sure your task file is named dm_tasks.py
)

# -----------------------------------------------
# Celery Beat schedule
# -----------------------------------------------
celery_app.conf.beat_schedule = {
    'fetch-scheduled-dms-every-minute': {
        'task': 'dm_tasks.schedule_dms_from_db',
        'schedule': 60.0,  # every minute
        'options': {'queue': 'dm_queue'},
    },
    'check-inbox-replies-every-30-mins': {
        'task': 'dm_tasks.check_replies_inbox_task',
        'schedule': 60.0,  # every 30 mins = 1800 seconds
        'options': {'queue': 'reply_queue'},
    },
}

# -----------------------------------------------
# UTC timezone — matches Firestore timestamps.
# -----------------------------------------------
celery_app.conf.timezone = 'UTC'

# -----------------------------------------------
# Import tasks so Celery finds decorators.
# -----------------------------------------------
import dm_tasks

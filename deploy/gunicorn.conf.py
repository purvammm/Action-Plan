"""gunicorn settings for reachdesk-web.service. The bind address comes from /etc/reachdesk/reachdesk.env."""
import os

bind = [os.environ.get("REACHDESK_WEB_BIND", "127.0.0.1:8770")]
workers = 2
worker_class = "gthread"
threads = 4
timeout = 60
graceful_timeout = 20
keepalive = 5
max_requests = 2000
max_requests_jitter = 200
limit_request_line = 8190
limit_request_fields = 100
forwarded_allow_ips = "127.0.0.1,::1"
proc_name = "reachdesk-web"
errorlog = "-"
loglevel = "info"
accesslog = "-"
# The path only (%(U)s): query strings never reach the journal. Caddy is the client, so log the forwarded address.
access_log_format = '%({x-forwarded-for}i)s "%(m)s %(U)s" %(s)s %(B)s %(M)sms'

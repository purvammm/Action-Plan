# A "CDN" URL that answers 302 to an internal address: tests whether redirects are checked too.
import http.server, sys

target = sys.argv[2]

class Redirect(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(302)
        self.send_header("Location", target)
        self.end_headers()

    def log_message(self, *args):
        pass

http.server.HTTPServer(("127.0.0.2", int(sys.argv[1])), Redirect).serve_forever()

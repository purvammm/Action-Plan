/* Sandbox-only shim: PostgreSQL refuses to run as root, and this sandbox
   cannot switch users. Report an unprivileged uid (nobody) to initdb,
   pg_ctl and postgres. Built by tools/sandbox/setup.sh. */
#include <sys/types.h>
uid_t geteuid(void) { return 65534; }
uid_t getuid(void) { return 65534; }

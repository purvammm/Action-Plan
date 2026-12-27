# shellcheck shell=bash
# emulator-env.sh: point this shell's AWS CLI and SDKs at AWS Emulator instead of AWS.
#
#   aws-emulator &                       # start it first (it serves https://127.0.0.1:9297)
#   source labs/tools/emulator-env.sh    # then source this file (do not run it)
#   aws sts get-caller-identity          # Account 000000000000 means you reached the emulator
#
# EMULATOR_PORT=9300 source labs/tools/emulator-env.sh   if you started it with -p 9300.
# Open a new terminal (or run: unset AWS_ENDPOINT_URL AWS_CONFIG_FILE AWS_SHARED_CREDENTIALS_FILE
# AWS_CA_BUNDLE AWS_DISABLE_HOST_PREFIX_INJECTION) to talk to your real account again.
_port="${EMULATOR_PORT:-9297}"
_dir="$HOME/.aws/emulator/$_port"
if [ ! -f "$_dir/emulator_credentials" ]; then
  echo "AWS Emulator does not seem to be running on port $_port (no $_dir/emulator_credentials)." >&2
  echo "Start it in another terminal with: aws-emulator" >&2
  # shellcheck disable=SC2317  # `return` works when sourced, `exit` when run
  return 1 2>/dev/null || exit 1
fi
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_PROFILE
export AWS_ENDPOINT_URL="https://127.0.0.1:$_port"
export AWS_SHARED_CREDENTIALS_FILE="$_dir/emulator_credentials"
export AWS_CONFIG_FILE="$_dir/config"
export AWS_CA_BUNDLE="$_dir/ca.pem"
export AWS_EC2_METADATA_DISABLED=true
export AWS_DISABLE_HOST_PREFIX_INJECTION=true
export AWS_REGION=ap-south-1
export AWS_DEFAULT_REGION=ap-south-1
export AWS_PAGER=""
echo "This shell now talks to AWS Emulator at $AWS_ENDPOINT_URL (Region $AWS_REGION)."
unset _port _dir

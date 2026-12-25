# Task 3: write `1.0.0.yaml` in this folder

`roadside/prompt.py` loads `prompts/roadside/<version>.yaml` (lesson 3.6's format) and refuses a file without these
keys:

| Key | What goes in it |
|---|---|
| `name`, `version` | `roadside` and `1.0.0`, matching the file path |
| `owner` | the team that answers for this prompt |
| `model_key` | the course model key you measured with, for example `local.small` |
| `changelog` | a list with one entry per version: `version`, `date`, `change`, then `measured`, `known_failures` and `next` after your runs |
| `system` | role, task, rules (including the 112 cases), definitions for `problem` and `priority`, the output contract; `$field_guide` inserts one line per schema field from your descriptions |
| `user` | the delimited email: `$received_at`, `$sender`, `$subject` and `$body`, for example inside `<email received_at="$received_at">` … `</email>` |

`render()` escapes `&`, `<` and `>` in the customer's values and raises an error for a variable it has no value for.
Write `$$` for a literal dollar sign.

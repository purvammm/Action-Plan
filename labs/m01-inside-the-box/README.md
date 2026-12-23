# Lab 1 · Inside the box

Look inside a small open model on your CPU: how a Pravah FAQ is tokenised in English, Hindi and Hinglish by two
production tokenisers, what the model's top-10 next-token probabilities look like, and how temperature and top-p
reshape them.

**Done when** `verify.sh` (or `verify.ps1`) prints `PASS`: the notebook or script regenerates `out/token_counts.csv`,
`out/top10.csv`, `out/sweep.csv` and two plots from a clean run, and the token counts match the fixture.

## Layout

| Path | What it is |
|---|---|
| `starter/inside_the_box.ipynb` (and `.py`) | The notebook you complete: three exercises raise `NotImplementedError` |
| `solution/inside_the_box.ipynb` (and `.py`) | A reference solution |
| `fixtures/token_counts.expected.csv` | Token counts recorded on 23 December 2026 with tiktoken 0.14 and transformers 5.27 |
| `verify.sh`, `verify.ps1` | Run the solution (or `--starter` / `-Starter`) and check the outputs; print PASS or FAIL |
| `expected-output.txt` | What a passing run prints |
| `pyproject.toml`, `uv.lock` | Locked dependencies (PyTorch CPU wheels on Windows and Linux) |

## Run it

Windows 11: open the Ubuntu (WSL 2) terminal and work in the Linux file system (`~/pravah`), not `/mnt/c`.
macOS and Linux: any terminal.

```bash
cd ~/pravah/labs/m01-inside-the-box
uv sync                      # about 300 MB the first time (PyTorch CPU, transformers)
./verify.sh                  # runs the solution and checks it: expect PASS
uv sync --group notebook     # optional: Jupyter
uv run jupyter lab starter/inside_the_box.ipynb
./verify.sh --starter        # check your own version
```

The first run downloads the model `Qwen/Qwen3.5-0.8B` (about 1.6 GB) into the Hugging Face cache and the tiktoken
encoding files. After that, set `HF_HUB_OFFLINE=1` and `TIKTOKEN_CACHE_DIR=~/.cache/tiktoken` to work offline.
Peak memory is about 4 GB; it runs on an 8 GB laptop with other applications closed.

## Cost

Nothing: no API calls, everything runs locally. Expect 20 to 60 seconds per run on a laptop CPU.

## Clean up

`rm -rf out .venv`. To reclaim disk, delete the model from the Hugging Face cache with
`uv run huggingface-cli delete-cache` (or remove `~/.cache/huggingface/hub/models--Qwen--Qwen3.5-0.8B`).

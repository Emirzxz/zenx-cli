# ZENX CLI

**ZENX CLI** is a lightweight AI chat and coding assistant for Node.js terminals, including Termux on Android, Linux, and Windows. It uses an OpenAI-compatible API at `https://bansos.gratis/v1`. Starter model names are provider-defined IDs and are not verified upstream models.

- Node.js 18.17+; ES modules; no runtime dependencies.
- Streaming chat, conversation context, usage, transcript saving, and terminal Markdown formatting.
- Optional project-aware agent mode with bounded file context and approved file/command operations.
- API keys come from `BANSOS_API_KEY` or a local mode-restricted configuration file. Never commit credentials.

## Run

```sh
npm test
BANSOS_API_KEY='your-key' node src/index.js
BANSOS_API_KEY='your-key' node /path/to/zenx-cli/src/index.js --agent
```

After publishing to npm, install with `npm install --global zenx-cli`, then run `zenx` or `zenx --agent`. For a local checkout, `npm link` adds the `zenx` executable. Termux users can install Node.js via the Termux package manager; the CLI uses built-in Node APIs and avoids native dependencies.

### API key and configuration

```sh
export BANSOS_API_KEY='your-key'
zenx
# or store securely via hidden interactive entry
zenx --set-key
```

The local config is `$XDG_CONFIG_HOME/zenx-cli/config.json` or `~/.config/zenx-cli/config.json`; directory/file permissions are restricted where supported. The environment variable takes precedence. `.env.example` is a reference only; ZENX does not implicitly load `.env` files.

Optional variables: `ZENX_MODEL` (default `gpt-6.3-astra`), `ZENX_BASE_URL` (default `https://bansos.gratis/v1`), `ZENX_TIMEOUT_MS` (default `120000`), and `XDG_CONFIG_HOME`.

## Commands

| Command | Purpose |
|---|---|
| `/help` | Show commands |
| `/model [name]` | Show or switch model |
| `/models` | Fetch `/models`, falling back to the starter list |
| `/clear` | Clear conversation and token totals |
| `/history` | Show recent conversation entries |
| `/save [file]` | Save JSON transcript (default `~/.zenx-history.json`) |
| `/config` | Show provider/config status without the key |
| `/usage` | Show provider-reported token counts |
| `/multiline` | Multi-line input, finish with `/send` (trailing `\\` also works) |
| `/exit` | Quit |

Initial catalog: `claude-fable-5.2`, `claude-opus-5.5`, `gpt-6.3-astra`, `gpt-6.2-sol`, `gemini-4-carbon`, `gemini-4-neon`, `deepseek-v4.1-flash-1017`, `deepseek-v4.1-flash-1214`, `qwen4-max`, `glm-5.4`, `kimi-k3.1-pro`, `minimax-m4`.

## Coding agent

Run ZENX from the project directory with `zenx --agent`. Automatic context is bounded and filters common generated/dependency folders and likely secret/binary files. Code sent to the provider leaves your machine; review provider policy and project contents first.

- `/inspect [path]`, `/read <path>` inspect project files.
- `/write <relative-path> [content]` creates/edits files; omit content to enter multiple lines and finish with `/write-end`. Overwrites need confirmation. Symlink escapes are rejected.
- `/run <command>` runs only after explicit interactive approval. Non-interactive execution is denied. Potentially destructive commands require typing `yes, run`; other commands require `yes`.
- `/git` inspects status and diff.

Model-generated shell commands are never executed automatically. Approval is not a sandbox: commands have the current user's privileges. Review all proposed edits and output.

## Privacy/security

Keys are not embedded in code, history, prompts, or normal configuration output. They are sent in an Authorization Bearer header to the configured provider. Saved transcripts include prompts and replies; protect them accordingly. File context is limited, but check content before sending proprietary code.

## Development

```sh
npm test
npm run lint
node src/index.js --help
node src/index.js --version
```

Tests use Node's built-in runner and temporary directories. See `LICENSE` for MIT terms.

## GitHub publishing

This working tree is prepared as the `zenx-cli` project. A GitHub repository must be created in the desired account and this checkout pushed to it; this run does not claim a repository was created or pushed.

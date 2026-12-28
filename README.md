# Task Garden

Turn a messy note into tasks you can edit, then watch a painted desert spring come to life as you finish them. Use Task Garden by hand, or let a model on your PC suggest tasks. Nothing goes into your inbox without your approval.

**[Try the live demo in your browser](https://task-garden-sunstone.glovedyarrow8.chatgpt.site/)**

Follow the tour to turn tomorrow’s errands into tasks, or choose **Try your own note** to make a checklist. Neither requires an account or installation. Supported browsers can also run English dictation and AI suggestions on your device, with an optional download.

**[Download for Windows x64 (ZIP, 26 MB)](https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.1/Task-Garden-Windows-x64.zip)** · [Release notes and checksum](https://github.com/ivangris/task-garden/releases/tag/v0.1.0-beta.1)

The Windows beta runs on your PC without a subscription, API key or developer tools.

![Task Garden welcome screen showing Sunstone Spring and the two ways to start](docs/images/welcome.jpg)

## Get the Windows app

1. Download **Task-Garden-Windows-x64.zip** using the link above. The **Source code** files on GitHub are for developers.
2. Right-click the ZIP and select **Extract All**. Open the extracted **Task Garden** folder. Keep the files together.
3. Double-click **Task Garden.exe**. A small window opens, then your browser shows Task Garden. Leave the small window open while you work. Your browser is the interface for the app on your PC.
4. Choose **Start manually**. In **Inbox**, choose **Add manually**, enter *Water the mint*, then **Create Task**. Mark it complete and open **Garden**. Use **Preview growth** to see all four garden stages without changing your progress.

To quit, click the small window and press **Ctrl+C**. To continue where you left off, open **Task Garden.exe** again. Closing the browser tab alone doesn't quit the app.

**Want a fresh start for a demonstration?** Open **Try as new user.cmd** instead. Each launch creates a separate, empty garden. It doesn't erase or show your regular tasks. To share Task Garden, send the [download link](https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.1/Task-Garden-Windows-x64.zip), not your own files.

<details>
<summary>Windows warnings, download verification and launch help</summary>

This beta is **not code-signed**. Windows may warn you about an unknown publisher. Keep Windows protections enabled. If you're unsure about a download, don't run it.

The [independent Windows check](https://github.com/ivangris/task-garden/actions/runs/52218654399) downloaded the published ZIP, matched its SHA-256, opened the packaged app in a new profile, saved a note, completed a task, loaded the garden and checked saved work after restart. This is a functional test, not a security certification.

To compare your file with the release, open PowerShell in the download folder and run:

```powershell
Get-FileHash .\Task-Garden-Windows-x64.zip -Algorithm SHA256
```

Expected SHA-256 for **0.1.0 Beta 1**: `255099bcc74bfdaec5d13a8e35d1883dcf2a88c4b31bbf5ff7941747167a66a5`. If it differs, don't open the file.

If your browser doesn't open, copy the address printed after **Task Garden** in the small window into your browser. If the app is already running, return to that window rather than starting a second copy. If files are missing, extract the entire ZIP again.

</details>

## Connect your own Ollama model

**Optional.** For typed notes and manual tasks, you're already set. To get suggestions, choose **Connect Ollama** on first launch or **Settings → Ollama setup** later.

1. [Install Ollama for Windows](https://ollama.com/download/windows) and open it. Keep it running on the same PC.
2. Open **PowerShell** from the Windows Start menu. Run these commands one at a time. Already have a local chat model? Skip the first command.

   ```powershell
   ollama pull gemma3:4b
   ollama list
   ```

   [Gemma 3 4B](https://ollama.com/library/gemma3:4b) is one example. You can use another [local chat model](https://ollama.com/library) that fits your computer and supports structured output. Avoid cloud and embedding models.
3. In Task Garden, choose **Refresh models**, select a model and choose **Test model**. This tries a short example about watering basil. It doesn't use your notes or save a task.
4. Choose **Save and open Capture**. Type *Water the mint tomorrow and pick up potting soil.* Select **Extract tasks**. Edit or reject suggestions, then choose **Add Tasks**. Only the tasks you approve go into Inbox.

![Ollama setup with a local model selected and the Test model button](docs/images/ollama-setup.jpg)

**No models listed?** Reopen PowerShell after installation, check that `ollama list` shows a local model, then refresh. If the test times out, let the model finish loading or try a smaller model. You can switch back to **Manual (no AI)** under **Settings → Extraction provider**.

## Local dictation setup

**Optional, separate from Ollama.** Whisper turns speech into text. FFmpeg converts browser audio for Whisper. Ollama is only needed if you also want task suggestions. These tools and models are separate downloads.

1. **Get Whisper.** Download the [Windows x64 ZIP](https://github.com/ggml-org/whisper.cpp/releases/download/v1.9.2/whisper-bin-x64.zip) from the [whisper.cpp 1.9.2 release](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.9.2). Choose **Extract All** and keep the extracted folder somewhere permanent, such as Documents. Inside **Release**, find **whisper-cli.exe**. Leave it beside its DLL files.
2. **Get the English speech model.** [Download ggml-base.en.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin) ([model details](https://huggingface.co/ggerganov/whisper.cpp/blob/main/ggml-base.en.bin)). Save it next to **whisper-cli.exe**. Don't open it.
3. **Install FFmpeg.** Open PowerShell and run the [Windows package command](https://www.gyan.dev/ffmpeg/builds/) below. If you don't have WinGet, use the [Windows builds linked by FFmpeg](https://ffmpeg.org/download.html) and add the folder containing `ffmpeg.exe` to your Windows user Path.

   ```powershell
   winget install "FFmpeg (Essentials Build)"
   ```

   Open a **new** PowerShell window and run `ffmpeg -version`. When you see a version, quit and reopen Task Garden.
4. Open **Settings → Local model setup**. In File Explorer, right-click each file and choose **Copy as path**. Paste the full paths **without quotation marks**.

   | Setting | What to enter |
   | --- | --- |
   | STT provider | **whisper.cpp** |
   | STT model | `ggml-base.en.bin` |
   | whisper.cpp executable | Path to **whisper-cli.exe** |
   | Whisper model path | Path to **ggml-base.en.bin** |

5. Select **Save Settings**, then **Check STT**. To test the entire setup, go to **Capture**, choose **Record**, allow microphone access, say *Water the garden tomorrow*, then choose **Stop**. Review the saved transcript in the composer. If Ollama is connected, suggestions appear automatically. After editing the text, choose **Update suggestions** before **Add Tasks**.

If the check passes but recording fails, verify microphone permission, check `ffmpeg -version` again and make sure the Whisper folder is intact. Typing still works without the voice tools.

## Your data and updates

Task Garden stores your work in your Windows account under `%LOCALAPPDATA%\Task Garden`. The app doesn't encrypt those files. Keep your notes and backups private.

Before updating, select **Settings → Create backup** and keep a copy somewhere safe. Quit Task Garden and extract the new ZIP into a new folder. Open **Task Garden.exe** from the new folder with the same Windows account to use your existing garden.

[Run from source](docs/DEVELOPMENT.md#local-development) · [How it works](docs/ARCHITECTURE.md) · [Build the guided demo](docs/PORTFOLIO.md) · [Windows release checks](docs/WINDOWS_RELEASE.md) · [License](LICENSE)

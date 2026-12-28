# Task Garden

Turn a messy note into tasks you can edit, then watch a painted desert spring come to life as you finish them. Use Task Garden by hand, or let a model on your PC suggest tasks. Nothing goes into your inbox without your approval.

**[Try the live demo in your browser](https://task-garden-sunstone.glovedyarrow8.chatgpt.site/)**

Follow the guided example or choose **Try your own note** for a checklist. No sign-in or installation is needed. The demo forgets your list when you reload. On supported desktop browsers, you can also try on-device English dictation and AI suggestions. The browser may need to download a speech pack or model first.

**[Download for Windows x64 (ZIP, 26 MB)](https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.2/Task-Garden-Windows-x64.zip)** · [Release notes and checksum](https://github.com/ivangris/task-garden/releases/tag/v0.1.0-beta.2)

**Beta 2 is for Windows x64. There’s no mobile app yet.** You can explore the demo on a phone, but mobile dictation and AI aren’t supported. The full app saves your work on your PC without a subscription or API key.

[Take the Capture tour](#get-the-windows-app) · [Choose a local model](#choosing-a-local-model) · [Set up voice notes](#local-dictation-setup) · [Update from Beta 1](#your-data-and-updates)

![Sunstone Spring in the Superbloom preview, with waterfalls, flowering cacti and all four garden stages](docs/images/beta2-sunstone.jpg)

## Get the Windows app

1. Download **Task-Garden-Windows-x64.zip** using the link above. The **Source code** files on GitHub are for developers.
2. Right-click the ZIP and select **Extract All**. Open the extracted **Task Garden** folder. Keep the files together.
3. Double-click **Task Garden.exe**. A small window opens, then your browser shows Task Garden. Leave the small window open while you work. Your browser is the interface for the app on your PC.
4. Choose **Start manually** to work without AI, or [connect a model](#connect-your-own-ollama-model). Open **Capture → Show me around** for a guided introduction using your own note.

![The welcome screen offers Connect Ollama and Start manually beside the painted spring](docs/images/beta2-start.jpg)

In **Inbox**, choose **Add manually**, enter *Water the mint*, then **Create Task**. Mark it complete and open **Garden**. You’ll see water return to the dry basin. Choose **Preview growth** to see all four stages without changing your progress.

![Sunstone Spring at First water after completing one task, with a small pool and the first signs of growth](docs/images/beta2-first-water.jpg)

To quit, click the small window and press **Ctrl+C**. To continue where you left off, open **Task Garden.exe** again. Closing the browser tab alone doesn't quit the app.

**Want a fresh start for a demonstration?** Open **Try as new user.cmd** instead. Each launch creates a separate, empty garden. It doesn't erase or show your regular tasks. To share Task Garden, send the [download link](https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.2/Task-Garden-Windows-x64.zip), not your own files.

<details>
<summary>Windows warnings, download verification and launch help</summary>

This beta is **not code-signed**. Windows may warn you about an unknown publisher. Keep Windows protections enabled. If you're unsure about a download, don't run it.

The [Windows download check](https://github.com/ivangris/task-garden/actions/workflows/windows-release.yml) tests the published ZIP on a separate Windows runner. It’s a functional check, not a security certification.

To compare your file with the release, open PowerShell in the download folder and run:

```powershell
Get-FileHash .\Task-Garden-Windows-x64.zip -Algorithm SHA256
```

Expected SHA-256 for **0.1.0 Beta 2**: `53069a30ac9e0434ec1e080015e43cf1fb8eec10c6d7440fc1ffa4d10f21f5f3`. If it differs, don't open the file.

If your browser doesn't open, copy the address printed after **Task Garden** in the small window into your browser. If the app is already running, return to that window rather than starting a second copy. If files are missing, extract the entire ZIP again.

</details>

## Choosing a local model

A **model** is the part that reads a note and suggests tasks. A **local** model does that work on your PC instead of sending your note to an online AI service. You need internet to download it, then your computer supplies the memory and processing power. **Ollama** is the program the Windows app uses to run these models. **Gemma** is one model family, not a requirement.

You can skip both and work manually. If you want AI in the Windows app, this beta connects to Ollama. The browser demo uses a separate built-in browser model when available; it never connects to your PC’s Ollama service.

| If you want… | Try this model | Approximate download |
| --- | --- | ---: |
| The model used for the recorded tour | [Gemma 3 4B](https://ollama.com/library/gemma3:4b) | 3.4 GB |
| A smaller option from a different family | [Llama 3.2 3B](https://ollama.com/library/llama3.2:3b) | 2 GB |
| The smallest of these downloads | [Gemma 3 1B](https://ollama.com/library/gemma3:1b) | 806 MB |

These are download sizes, not memory requirements. Smaller models often run faster on modest PCs but may miss details. A bigger model can still make mistakes. You can also choose another compatible local chat model from the [Ollama library](https://ollama.com/library). Avoid cloud models, which run elsewhere, and embedding models, which don’t write task lists.

**How do I compare them?** Try the same note with each: *Return the library books tomorrow. Pick up six bananas.* Check both errands, the date and the quantity. In the example below, the model suggested *Pick up bananas*. You can put *six* back in the title before choosing **Add Tasks**. To try another model, use **Settings → Ollama setup**.

![The Capture tour highlights an editable task title. The note asks for six bananas but the second suggestion omits the quantity.](docs/images/beta2-guided-review.jpg)

## Connect your own Ollama model

1. [Install Ollama for Windows](https://ollama.com/download/windows) and open it. Keep it running on the same PC.
2. Choose **Connect Ollama** on first launch, or **Settings → Ollama setup** later. Under **Download a local chat model**, select one example. This changes the command, not your installed models.
3. Choose **Copy**, open **PowerShell** from the Windows Start menu, paste the command and press Enter. Wait for it to finish. If you already have a compatible model, skip this download.
4. Choose **Refresh models**, pick the installed model and click **Test model**. The test uses a short sample about watering basil, not your notes. It doesn’t save a task.
5. Choose **Save and open Capture**. Select **Show me around**, type a note, then choose **Extract tasks**. Edit or reject suggestions before choosing **Add Tasks**.

![Connect Ollama shows a sample download command, the installed model picker and the Test model button](docs/images/beta2-models.jpg)

**No models listed?** Run `ollama list` in a new PowerShell window and refresh the list. If the test times out, let the model finish loading or try a smaller one. To turn suggestions off, choose **Settings → Extraction provider → Manual (no AI)** and save.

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

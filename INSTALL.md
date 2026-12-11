# Install Stillroom manually

For the Windows launcher that opens Stillroom directly in your browser, follow [WINDOWS-APP.md](WINDOWS-APP.md). The steps below install the browser extension.

Use desktop **Google Chrome** or **Brave**. Stillroom loads directly from its folder; no build command or installer is needed.

## 1. Download and extract

1. Open the [latest Stillroom release](https://github.com/RDXFGXY1/stillroom/releases/latest).
2. Under **Assets**, download **stillroom.zip**. This is the complete extension, including all 15 video backgrounds (about 526 MB).
3. Extract the ZIP to a permanent folder, such as `Documents/Stillroom`. On Windows, right-click the ZIP and choose **Extract All**.
4. Open the extracted folder and find `manifest.json`. This is the folder you will select in the browser.

Choose **stillroom.zip** instead of GitHub's automatic **Source code** downloads to get the bundled videos. Keep the extracted folder after installation: the browser loads the extension from that location.

## 2. Load it in your browser

| Browser | Type this in the address bar |
| --- | --- |
| Google Chrome | `chrome://extensions` |
| Brave | `brave://extensions` |

1. Turn on **Developer mode** on the extensions page.
2. Click **Load unpacked**.
3. Select the extracted folder containing `manifest.json`, then confirm the folder selection.
4. Check that **Stillroom — Study Space** appears and is enabled.
5. Open the browser's Extensions menu, pin Stillroom if desired, and click its icon to open the workspace.

Keep Developer mode enabled for the unpacked installation. The Chrome loading steps follow [Google's unpacked-extension guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).

## Update an existing installation

1. Open Stillroom and use **Backup** to export your workspace before updating.
2. Close its workspace tabs and download the new release ZIP.
3. Extract it and replace the extension files in the **same folder used by your current installation**.
4. Return to your browser's extensions page and click **Reload** on the Stillroom card.
5. Open Stillroom again using its toolbar icon. Version 2.6 adds permission for the Stillroom Together server so activated beta members can use shared rooms and chat. Review the browser permission prompt if shown.

Keep the same browser profile, folder, and installation to preserve your saved workspace. **Do not uninstall and reinstall to update.** The Updates panel announces new versions and shows release notes; unpacked installations are updated using these manual steps.

## Common problems

- **“Manifest file is missing or unreadable”:** Fully extract the ZIP and select the folder that directly contains `manifest.json`. If there is another folder inside the extracted folder, open it first.
- **No “Load unpacked” button:** Check that Developer mode is on. A browser managed by your school or workplace may restrict extension installation.
- **Background videos are missing:** Download the complete release ZIP and copy its `wallpapers/` folder into the extension folder, then reload Stillroom.
- **Still seeing the old version:** Click Reload on the extensions page, close old Stillroom tabs, and reopen it from the toolbar icon.
- **The folder was moved or deleted:** Restore it to its original location before reloading the extension.

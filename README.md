# vm-serial-console

A Claude skill for working on a virtual machine through its xterm.js serial
console in a browser tab. Claude reads the terminal as text and sends commands
through the page, so there are no screenshots, no access to the hypervisor host
and no network setup in the guest.

Typical use: a VM that no longer boots (kernel panic, emergency mode, broken
fstab or GRUB). You boot a rescue ISO, share the console tab, and Claude inspects
the system and proposes fixes.

## Requirements

- Claude Code or the Claude desktop app, with the Claude in Chrome extension
  connected.
- A hypervisor web console that offers an xterm.js serial terminal. Verified on
  Proxmox VE.
- A serial port on the VM. On Proxmox VE: Hardware → Add → Serial Port. If the
  VM was running when you added it, stop and start the VM; a reboot from inside
  the guest does not activate the port.

## Set up Claude in Chrome

The skill drives the console tab through the Claude in Chrome extension.

1. Install the extension from the
   [Chrome Web Store](https://chromewebstore.google.com/detail/fcoeoabgfenejglbffodgkkbkcdhcgfn).
2. Click the Claude icon in the Chrome toolbar and sign in with the same account
   you use in Claude Code or the Claude desktop app. A paid Claude plan is required.
3. Connect it:
   - Claude desktop app: nothing more to do while Chrome is open and signed in.
   - Claude Code in a terminal: start with `claude --chrome`, or run `/chrome`
     inside a session. Not supported under WSL.

The extension can sign out when Chrome restarts. If Claude reports that Chrome is
not connected, open the extension and sign in again.

## Install the skill

Clone into your personal skills folder:

```
git clone https://github.com/rendyuwu/claude-skill-vm-serial-console ~/.claude/skills/vm-serial-console
```

To share it with one project instead, clone into `.claude/skills/vm-serial-console`
inside that project and commit it.

## Use

Boot the VM into a rescue environment, then ask, for example:

> My VM hits a kernel panic on boot. It is booted into a rescue ISO and has a
> serial port. Help me look at it through the serial console.

Claude walks through the setup: one browser tab to share, and one command to
type in the graphical console.

## Walkthrough

### 1. Open a root terminal in the rescue environment

Boot the VM into your rescue environment the way you normally do (GParted Live
in this example) and open a terminal as root in the graphical console.

![Root terminal in the rescue environment](docs/images/01-rescue-root-terminal.png)

### 2. Ask Claude to create its tab group

Claude opens one empty tab in a new tab group in Chrome. Only tabs in that
group are visible to Claude.

![Tab group created by Claude, holding one empty tab](docs/images/02-claude-tab-group.png)

### 3. Open the xterm.js console in Claude's tab

1. In the VM view, open the **Console** dropdown and choose **xterm.js**.

   ![Console dropdown in the VM view](docs/images/03a-console-menu-xtermjs.png)

2. A popup window opens. Copy its link, then **close the popup**. The serial
   console serves one session at a time, so a popup left open keeps Claude's tab
   from receiving anything.

   ![xterm.js popup with its address bar](docs/images/03b-xtermjs-popup-copy-link.png)

3. Switch to the tab in Claude's tab group and paste the link there.

   ![Console link opened in Claude's tab](docs/images/03c-paste-link-in-claude-tab.png)

A lone "starting serial terminal" line is normal at this point: the host side
is connected and the guest has not put a shell on the serial port yet.

### 4. Start a shell on the serial port

In the root terminal from step 1, run:

```
setsid agetty -a root -L ttyS0 115200 xterm &
```

![The command in the rescue terminal](docs/images/04a-run-agetty.png)

Then check the tab in Claude's tab group: it now shows a root shell.

![Root shell in Claude's tab](docs/images/04b-shell-in-claude-tab.png)

This logs root in on the serial port without a password, so it is open to
anyone who can open this VM's console until the rescue environment shuts down.

## What Claude will and will not do

- Works only inside the console tab you share.
- Inspects read-only first, and asks before any command that writes to the VM's
  disks.
- Does not type passwords and does not touch the hypervisor.
- Works without internet in the rescue environment, which is the usual case.
  When a step needs it, such as installing a package, Claude asks and you set
  up the network.

## Development

`scripts/console-helper.js` is the code injected into the console page.
Check it offline with:

```
node scripts/selfcheck.js
```

## License

MIT. See [LICENSE](LICENSE).

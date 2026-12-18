+++
title = "setup"
description = "what i'm running, as of december 2026."
template = "setup.html"

# The desk drawing: each part is a hotspot in templates/setup.html with the
# same id. Click one to see these rows.
[[extra.parts]]
id = "pc"
name = "the pc"
blurb = "i built it myself"
where = "pc"
rows = [
  ["cpu", "ryzen 5 9600x"],
  ["gpu", "radeon rx 9070"],
  ["ram", "32 gb ddr5"],
  ["board", "asus tuf gaming b650-plus wifi"],
  ["storage", "1 tb nvme, plus a 1 tb hdd"],
]

[[extra.parts]]
id = "cpu"
name = "cpu"
blurb = "ryzen 5 9600x"
where = "pc"
rows = [
  ["chip", "amd ryzen 5 9600x"],
  ["cores", "6 cores, 12 threads"],
  ["clock", "3.9 ghz, boosts to 5.4"],
  ["arch", "zen 5, on am5"],
  ["power", "65 w"],
]

[[extra.parts]]
id = "gpu"
name = "gpu"
blurb = "radeon rx 9070"
where = "pc"
rows = [
  ["card", "amd radeon rx 9070"],
  ["vram", "16 gb gddr6"],
  ["arch", "rdna 4"],
  ["driver", "amdgpu + mesa, nothing to install on arch"],
]

[[extra.parts]]
id = "ram"
name = "ram"
blurb = "32 gb ddr5"
where = "pc"
rows = [
  ["size", "32 gb"],
  ["type", "ddr5"],
]

[[extra.parts]]
id = "board"
name = "motherboard"
blurb = "asus tuf b650-plus wifi"
where = "pc"
rows = [
  ["board", "asus tuf gaming b650-plus wifi"],
  ["chipset", "amd b650, am5 socket"],
  ["extras", "wifi 6 and bluetooth on board"],
]

[[extra.parts]]
id = "storage"
name = "storage"
blurb = "2 tb across two drives"
where = "pc"
rows = [
  ["nvme", "crucial t500, 1 tb, pcie 4.0"],
  ["hdd", "toshiba 1 tb, an old 2.5 inch laptop drive"],
]

[[extra.parts]]
id = "main"
where = "desk"
name = "main screen"
blurb = "samsung 4k"
rows = [
  ["screen", "samsung 4k"],
  ["res", "3840 × 2160 at 60 hz"],
  ["on it", "hyprland, tiled"],
]

[[extra.parts]]
id = "side"
where = "desk"
name = "side screen"
blurb = "lg 1080p"
rows = [
  ["screen", "lg full hd"],
  ["res", "1920 × 1080 at 60 hz"],
  ["where", "off to the right, sat a bit lower"],
]

[[extra.parts]]
id = "keyboard"
where = "desk"
name = "keyboard"
blurb = "aula f87 pro"
rows = [
  ["board", "aula f87 pro"],
  ["layout", "tkl, 87 keys"],
  ["build", "gasket mount, hot-swap, five layers of foam"],
  ["colour", "cyan blue and black"],
  ["connects", "usb-c, 2.4 ghz or bluetooth"],
]

[[extra.parts]]
id = "mouse"
where = "desk"
name = "mouse"
blurb = "attack shark x3"
rows = [
  ["mouse", "attack shark x3"],
  ["sensor", "pixart paw3395, up to 26,000 dpi"],
  ["weight", "49 g"],
  ["polling", "1000 hz"],
  ["colour", "cyan blue and black"],
  ["connects", "2.4 ghz dongle, bluetooth or usb-c"],
]

[[extra.parts]]
id = "phones"
where = "desk"
name = "headphones"
blurb = "jbl tune 720bt"
rows = [
  ["phones", "jbl tune 720bt"],
  ["connects", "bluetooth"],
]

# Software: plain ledger under the drawing.
[[extra.groups]]
name = "system"
rows = [
  ["os", "arch linux"],
  ["wm", "hyprland, with the config in lua"],
  ["rice", "dusky dotfiles. matugen pulls the colours out of the wallpaper"],
  ["desktop", "scuttle, my own shell: bar, launcher and notifications in one"],
  ["browser", "zen"],
]

[[extra.groups]]
name = "terminal"
rows = [
  ["terminal", "ghostty"],
  ["shell", "zsh with starship, atuin for history, zoxide for cd"],
  ["editor", "neovim"],
  ["font", "jetbrains mono nerd font"],
  ["helper", "claude code"],
]

[[extra.groups]]
name = "making things"
rows = [
  ["pcbs", "kicad"],
  ["cad", "fusion 360 (in wine), then cura for the 3d printer"],
  ["maps", "openorienteering mapper"],
  ["this site", "zola, on github pages"],
]

[[extra.groups]]
name = "games"
rows = [
  ["minecraft", "prism launcher, plus waywall for speedruns"],
  ["the rest", "steam"],
]
+++

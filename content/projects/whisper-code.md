+++
title = "whisper-code"
description = "voice dictation for writing rust code, and eventually other languages."
weight = 0

[extra]
now = true
repo = "https://github.com/Squandit/whisper-code"
# where it's at, drawn as an orienteering course: start, one control per step, finish
course = ["dictation", "typing", "rust code", "app", "voice nav"]
at = 3
+++

you talk, it waits for a pause, then whisper turns what you said into text. it all runs on your own computer.

where it's at: live dictation works, and on linux it can type straight into whatever window you're in. now i'm getting a small local model to turn the words into actual rust, and the app has its first setup screens. moving the cursor by voice comes after that.

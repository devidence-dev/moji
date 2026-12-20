# Manual verification

Target: GNOME Shell 50 on Wayland. Record the Shell version, distribution, session type and tested application when executing a check.

| Check                                                                                                     | Status  |
| --------------------------------------------------------------------------------------------------------- | ------- |
| Install the generated extension package                                                                   | Pending |
| Enable and disable repeatedly without Shell errors                                                        | Pending |
| Open the native preferences window                                                                        | Pending |
| Confirm ordinary typing remains unaffected by the scaffold                                                | Pending |
| After committing a character, typing the next one quickly is not lost due to a client input method reset | Pending |

The following input prototype checks will become applicable after implementation.

- Quick taps, rapid typing, modifiers, repeated keys and input method composition.
- Activation and cancellation, selection, uppercase letters and insertion into the focused field.
- Focus changes, lock screen, password fields and extension teardown.
- GTK, VTE terminals, native Wayland browsers and Electron.

Record failures and unsupported application paths explicitly.

# Terminal demo for the README. Record with VHS (https://github.com/charmbracelet/vhs): vhs docs/media/demo.tape
# Needs kdev, flutter, xcodegen and a JDK + Android SDK on PATH. The kdev() wrapper shows only kdev's own progress lines (▸ ✓ ✗ ·) and hides the scaffold and Gradle logs.
Output docs/media/demo.gif
Set Shell "bash"
Set FontSize 19
Set Width 1480
Set Height 700
Set Padding 28
Set Theme "Catppuccin Mocha"
Set TypingSpeed 40ms
Set WaitTimeout 600s
Set WaitPattern /^\$\s*$/

Hide
Type "export PS1='$ ' PATH=$PATH"
Enter
Type `kdev(){ case "$1" in create|build|module) command kdev "$@" 2>&1 | grep -E '^ *(▸|✓|✗|·)|^Creating' ;; *) command kdev "$@" ;; esac; }`
Enter
Type "rm -rf /tmp/kdev-demo && mkdir -p /tmp/kdev-demo && cd /tmp/kdev-demo && clear"
Enter
Wait
Show

Type "# One command, four platforms"
Enter
Type 'kdev create app --name "My Shop" --app-id com.example.myshop --platforms all --yes'
Enter
Sleep 1s
Hide
Wait
Show
Sleep 3s
Hide
Type "cd my-shop && clear"
Enter
Wait
Show
Type "# Same layers, same class names on every platform"
Enter
Type "kdev where HomeViewModel"
Enter
Sleep 3s
Type "kdev where GetTipsUseCase"
Enter
Sleep 3.5s
Hide
Type "clear"
Enter
Show
Type "# A build-level module on every platform, wired into each app"
Enter
Type "kdev module create payment"
Enter
Wait
Sleep 3s
Type "# Package with each platform's own tool"
Enter
Type "kdev build --platform android"
Enter
Sleep 1s
Hide
Wait
Show
Sleep 4s

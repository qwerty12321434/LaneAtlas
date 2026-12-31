@echo off
cd /d "%~dp0web"
setlocal
set "RUNTIME=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies"
set "PATH=%PATH%;%RUNTIME%\node\bin;%RUNTIME%\bin\fallback"
if not exist node_modules\vite\bin\vite.js (
 call pnpm install --frozen-lockfile || goto error
)
node start.mjs %1
if errorlevel 1 goto error
exit /b
:error
echo Check Node.js and pnpm.
pause
exit /b 1


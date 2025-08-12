@echo off
setlocal enabledelayedexpansion

REM Sector7 Gaming Platform Setup Script for Windows
REM This script automates the installation and configuration process

echo 🚀 Sector7 Gaming Platform Setup
echo ==================================

REM Check prerequisites
echo [INFO] Checking prerequisites...

REM Check Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed. Please install Node.js ^>= 16.0.0
    echo Download from: https://nodejs.org/
    pause
    exit /b 1
)

for /f "tokens=1,2 delims=." %%a in ('node --version') do set NODE_VERSION=%%a
set NODE_VERSION=!NODE_VERSION:~1!
if !NODE_VERSION! lss 16 (
    echo [ERROR] Node.js version must be ^>= 16.0.0. Current version: 
    node --version
    pause
    exit /b 1
)

echo [SUCCESS] Node.js version: 
node --version

REM Check npm
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] npm is not installed. Please install npm ^>= 8.0.0
    pause
    exit /b 1
)

for /f "tokens=1 delims=." %%a in ('npm --version') do set NPM_VERSION=%%a
if !NPM_VERSION! lss 8 (
    echo [ERROR] npm version must be ^>= 8.0.0. Current version: 
    npm --version
    pause
    exit /b 1
)

echo [SUCCESS] npm version: 
npm --version

REM Check Git
git --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [WARNING] Git is not installed. Some features may not work properly.
    echo Download from: https://git-scm.com/
) else (
    echo [SUCCESS] Git version: 
    git --version
)

echo.
echo [INFO] Installing dependencies...

REM Install root dependencies
echo [INFO] Installing root dependencies...
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install root dependencies
    pause
    exit /b 1
)

REM Install contract dependencies
echo [INFO] Installing smart contract dependencies...
cd contracts
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install contract dependencies
    pause
    exit /b 1
)
cd ..

REM Install API dependencies
echo [INFO] Installing API dependencies...
cd api
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install API dependencies
    pause
    exit /b 1
)
cd ..

REM Install tools dependencies
echo [INFO] Installing tools dependencies...
cd tools
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Failed to install tools dependencies
    pause
    exit /b 1
)
cd ..

echo [SUCCESS] All dependencies installed successfully!

echo.
echo [INFO] Setting up environment files...

REM API environment
if not exist "api\.env" (
    echo [INFO] Creating API environment file...
    copy "api\env.example" "api\.env" >nul
    echo [WARNING] Please update api\.env with your configuration
) else (
    echo [INFO] API environment file already exists
)

REM Tools environment
if not exist "tools\.env" (
    echo [INFO] Creating tools environment file...
    (
        echo # Sector7 Tools Environment Configuration
        echo RPC_URL=http://localhost:8545
        echo GAME_TOKEN_ADDRESS=0x0000000000000000000000000000000000000000
        echo TOKEN_STORE_ADDRESS=0x0000000000000000000000000000000000000000
        echo PLAY_GAME_ADDRESS=0x0000000000000000000000000000000000000000
    ) > "tools\.env"
    echo [WARNING] Please update tools\.env with your configuration
) else (
    echo [INFO] Tools environment file already exists
)

echo.
echo [INFO] Creating necessary directories...

REM Create logs directory for API
if not exist "api\logs" mkdir "api\logs"

REM Create database directory for tools
if not exist "tools\database" mkdir "tools\database"

echo [SUCCESS] Directories created successfully!

echo.
echo [INFO] Setting up database...

REM Check if SQLite is available (basic check)
echo [INFO] SQLite availability will be checked when running the leaderboard tool
echo [WARNING] If SQLite is not available, please install it from: https://www.sqlite.org/download.html

echo.
echo [INFO] Compiling smart contracts...

cd contracts
call npm run compile
if %errorlevel% neq 0 (
    echo [ERROR] Failed to compile smart contracts
    pause
    exit /b 1
)
cd ..

echo [SUCCESS] Smart contracts compiled successfully!

echo.
echo [INFO] Running smart contract tests...

cd contracts
call npm test
if %errorlevel% neq 0 (
    echo [WARNING] Some tests failed. Please check the output above.
) else (
    echo [SUCCESS] All tests passed!
)
cd ..

echo.
echo 🎉 Setup completed successfully!
echo ================================
echo.
echo Next steps:
echo.
echo 1. 📝 Configure environment files:
echo    - Update api\.env with your blockchain configuration
echo    - Update tools\.env with contract addresses
echo.
echo 2. 🚀 Deploy smart contracts:
echo    npm run deploy:localhost
echo.
echo 3. 🌐 Start the platform:
echo    npm run start:dev
echo.
echo 4. 📱 Access the platform:
echo    - Frontend: http://localhost:3000
echo    - API: http://localhost:3001
echo    - Leaderboard: http://localhost:3002
echo.
echo 📚 For more information, see README.md
echo.
pause 
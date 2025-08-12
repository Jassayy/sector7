#!/bin/bash

# Sector7 Gaming Platform Setup Script
# This script automates the installation and configuration process

set -e

echo "🚀 Sector7 Gaming Platform Setup"
echo "=================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js >= 16.0.0"
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 16 ]; then
        print_error "Node.js version must be >= 16.0.0. Current version: $(node --version)"
        exit 1
    fi
    
    print_success "Node.js version: $(node --version)"
    
    # Check npm
    if ! command -v npm &> /dev/null; then
        print_error "npm is not installed. Please install npm >= 8.0.0"
        exit 1
    fi
    
    NPM_VERSION=$(npm --version | cut -d'.' -f1)
    if [ "$NPM_VERSION" -lt 8 ]; then
        print_error "npm version must be >= 8.0.0. Current version: $(npm --version)"
        exit 1
    fi
    
    print_success "npm version: $(npm --version)"
    
    # Check Git
    if ! command -v git &> /dev/null; then
        print_warning "Git is not installed. Some features may not work properly."
    else
        print_success "Git version: $(git --version)"
    fi
}

# Install dependencies
install_dependencies() {
    print_status "Installing dependencies..."
    
    # Install root dependencies
    print_status "Installing root dependencies..."
    npm install
    
    # Install contract dependencies
    print_status "Installing smart contract dependencies..."
    cd contracts
    npm install
    cd ..
    
    # Install API dependencies
    print_status "Installing API dependencies..."
    cd api
    npm install
    cd ..
    
    # Install tools dependencies
    print_status "Installing tools dependencies..."
    cd tools
    npm install
    cd ..
    
    print_success "All dependencies installed successfully!"
}

# Setup environment files
setup_environment() {
    print_status "Setting up environment files..."
    
    # API environment
    if [ ! -f "api/.env" ]; then
        print_status "Creating API environment file..."
        cp api/env.example api/.env
        print_warning "Please update api/.env with your configuration"
    else
        print_status "API environment file already exists"
    fi
    
    # Tools environment
    if [ ! -f "tools/.env" ]; then
        print_status "Creating tools environment file..."
        cat > tools/.env << EOF
# Sector7 Tools Environment Configuration
RPC_URL=http://localhost:8545
GAME_TOKEN_ADDRESS=0x0000000000000000000000000000000000000000
TOKEN_STORE_ADDRESS=0x0000000000000000000000000000000000000000
PLAY_GAME_ADDRESS=0x0000000000000000000000000000000000000000
EOF
        print_warning "Please update tools/.env with your configuration"
    else
        print_status "Tools environment file already exists"
    fi
}

# Compile smart contracts
compile_contracts() {
    print_status "Compiling smart contracts..."
    
    cd contracts
    
    if npm run compile; then
        print_success "Smart contracts compiled successfully!"
    else
        print_error "Failed to compile smart contracts"
        exit 1
    fi
    
    cd ..
}

# Create necessary directories
create_directories() {
    print_status "Creating necessary directories..."
    
    # Create logs directory for API
    mkdir -p api/logs
    
    # Create database directory for tools
    mkdir -p tools/database
    
    print_success "Directories created successfully!"
}

# Setup database
setup_database() {
    print_status "Setting up database..."
    
    cd tools
    
    # Check if SQLite is available
    if command -v sqlite3 &> /dev/null; then
        print_success "SQLite is available"
    else
        print_warning "SQLite is not installed. The leaderboard tool may not work properly."
        print_warning "Please install SQLite3:"
        print_warning "  Ubuntu/Debian: sudo apt-get install sqlite3"
        print_warning "  macOS: brew install sqlite3"
        print_warning "  Windows: Download from https://www.sqlite.org/download.html"
    fi
    
    cd ..
}

# Run tests
run_tests() {
    print_status "Running smart contract tests..."
    
    cd contracts
    
    if npm test; then
        print_success "All tests passed!"
    else
        print_warning "Some tests failed. Please check the output above."
    fi
    
    cd ..
}

# Display next steps
display_next_steps() {
    echo ""
    echo "🎉 Setup completed successfully!"
    echo "================================"
    echo ""
    echo "Next steps:"
    echo ""
    echo "1. 📝 Configure environment files:"
    echo "   - Update api/.env with your blockchain configuration"
    echo "   - Update tools/.env with contract addresses"
    echo ""
    echo "2. 🚀 Deploy smart contracts:"
    echo "   npm run deploy:localhost"
    echo ""
    echo "3. 🌐 Start the platform:"
    echo "   npm run start:dev"
    echo ""
    echo "4. 📱 Access the platform:"
    echo "   - Frontend: http://localhost:3000"
    echo "   - API: http://localhost:3001"
    echo "   - Leaderboard: http://localhost:3002"
    echo ""
    echo "📚 For more information, see README.md"
    echo ""
}

# Main setup function
main() {
    echo "Starting setup process..."
    echo ""
    
    check_prerequisites
    install_dependencies
    setup_environment
    create_directories
    setup_database
    compile_contracts
    run_tests
    display_next_steps
}

# Run main function
main "$@"

// WebADB Application
class WebADB {
    constructor() {
        this.device = null;
        this.connection = null;
        this.init();
    }

    // Android device vendor IDs
    static VENDOR_IDS = [
        { vendorId: 0x18D1 }, // Google
        { vendorId: 0x04E8 }, // Samsung
        { vendorId: 0x2717 }, // Xiaomi
        { vendorId: 0x2A70 }, // OnePlus
        { vendorId: 0x0BB4 }, // HTC
        { vendorId: 0x12D1 }, // Huawei
        { vendorId: 0x0FCE }, // Sony
        { vendorId: 0x22B8 }, // Motorola
        { vendorId: 0x1004 }, // LG
        { vendorId: 0x0955 }, // NVIDIA
        { vendorId: 0x05C6 }, // Qualcomm
        { vendorId: 0x2916 }, // Vivo
        { vendorId: 0x2D95 }, // Oppo
    ];

    init() {
        // Check WebUSB support
        if (!navigator.usb) {
            alert('WebUSB not supported! Use Chrome, Edge, or Opera.');
            return;
        }

        // Get DOM elements
        this.elements = {
            status: document.getElementById('status'),
            connectBtn: document.getElementById('connectBtn'),
            disconnectBtn: document.getElementById('disconnectBtn'),
            deviceInfo: document.getElementById('deviceInfo'),
            actionPanel: document.getElementById('actionPanel'),
            logConsole: document.getElementById('logConsole'),
            deviceModel: document.getElementById('deviceModel'),
            deviceManufacturer: document.getElementById('deviceManufacturer'),
            deviceSerial: document.getElementById('deviceSerial'),
            deviceVendor: document.getElementById('deviceVendor'),
            deviceProduct: document.getElementById('deviceProduct'),
            testBtn: document.getElementById('testBtn'),
            infoBtn: document.getElementById('infoBtn'),
        };

        // Setup event listeners
        this.elements.connectBtn.addEventListener('click', () => this.connect());
        this.elements.disconnectBtn.addEventListener('click', () => this.disconnect());
        this.elements.testBtn.addEventListener('click', () => this.testConnection());
        this.elements.infoBtn.addEventListener('click', () => this.showDeviceInfo());

        // Listen for device disconnect
        navigator.usb.addEventListener('disconnect', (event) => {
            if (event.device === this.device) {
                this.log('Device disconnected', 'error');
                this.onDisconnected();
            }
        });

        this.log('WebADB ready! Click "Connect Device" to begin.', 'success');
    }

    // Connect to device
    async connect() {
        try {
            this.log('Requesting USB device...', 'info');
            this.updateStatus('connecting', 'Connecting...');
            this.elements.connectBtn.disabled = true;

            // Request device
            this.device = await navigator.usb.requestDevice({
                filters: WebADB.VENDOR_IDS
            });

            if (!this.device) {
                throw new Error('No device selected');
            }

            this.log(`Selected: ${this.device.productName || 'Unknown Device'}`, 'success');

            // Open device
            await this.device.open();
            this.log('Device opened', 'success');

            // Select configuration
            if (this.device.configuration === null) {
                await this.device.selectConfiguration(1);
            }

            // Find ADB interface
            const adbInterface = this.findADBInterface();
            if (!adbInterface) {
                throw new Error('ADB interface not found. Enable USB debugging!');
            }

            this.log(`ADB interface found: ${adbInterface.interfaceNumber}`, 'success');

            // Claim interface
            await this.device.claimInterface(adbInterface.interfaceNumber);
            this.log('Interface claimed', 'success');

            // Get endpoints
            const endpoints = adbInterface.alternates[0].endpoints;
            const inEndpoint = endpoints.find(ep => ep.direction === 'in');
            const outEndpoint = endpoints.find(ep => ep.direction === 'out');

            if (!inEndpoint || !outEndpoint) {
                throw new Error('Endpoints not found');
            }

            this.connection = {
                device: this.device,
                interface: adbInterface,
                inEndpoint: inEndpoint.endpointNumber,
                outEndpoint: outEndpoint.endpointNumber,
            };

            this.onConnected();

        } catch (error) {
            this.log(`Error: ${error.message}`, 'error');
            this.updateStatus('disconnected', 'Connection Failed');
            this.elements.connectBtn.disabled = false;
        }
    }

    // Find ADB interface
    findADBInterface() {
        for (const iface of this.device.configuration.interfaces) {
            const alt = iface.alternates[0];
            // ADB: class 255, subclass 66, protocol 1
            if (alt.interfaceClass === 255 && 
                alt.interfaceSubclass === 66 && 
                alt.interfaceProtocol === 1) {
                return iface;
            }
        }
        return null;
    }

    // On connected
    onConnected() {
        this.updateStatus('connected', '✓ Connected');
        this.elements.connectBtn.style.display = 'none';
        this.elements.disconnectBtn.style.display = 'block';
        this.elements.deviceInfo.style.display = 'block';
        this.elements.actionPanel.style.display = 'block';

        // Update device info
        this.updateDeviceInfo();
        
        this.log('✓ Device ready!', 'success');
    }

    // Update device info
    updateDeviceInfo() {
        if (!this.device) return;

        this.elements.deviceModel.textContent = this.device.productName || 'Unknown';
        this.elements.deviceManufacturer.textContent = this.device.manufacturerName || 'Unknown';
        this.elements.deviceSerial.textContent = this.device.serialNumber || 'Unknown';
        this.elements.deviceVendor.textContent = `0x${this.device.vendorId.toString(16).padStart(4, '0')}`;
        this.elements.deviceProduct.textContent = `0x${this.device.productId.toString(16).padStart(4, '0')}`;
    }

    // Disconnect
    async disconnect() {
        try {
            if (this.device && this.device.opened) {
                await this.device.close();
            }
            this.log('Disconnected', 'info');
            this.onDisconnected();
        } catch (error) {
            this.log(`Disconnect error: ${error.message}`, 'error');
        }
    }

    // On disconnected
    onDisconnected() {
        this.device = null;
        this.connection = null;
        
        this.updateStatus('disconnected', 'Not Connected');
        this.elements.connectBtn.style.display = 'block';
        this.elements.connectBtn.disabled = false;
        this.elements.disconnectBtn.style.display = 'none';
        this.elements.deviceInfo.style.display = 'none';
        this.elements.actionPanel.style.display = 'none';
    }

    // Test connection
    testConnection() {
        if (this.connection) {
            this.log('✓ Connection test: OK', 'success');
            this.log('Device is connected and ready', 'info');
        } else {
            this.log('✗ Connection test: Failed', 'error');
        }
    }

    // Show device info in log
    showDeviceInfo() {
        if (!this.device) return;
        
        this.log('=== Device Information ===', 'info');
        this.log(`Model: ${this.device.productName || 'Unknown'}`, 'info');
        this.log(`Manufacturer: ${this.device.manufacturerName || 'Unknown'}`, 'info');
        this.log(`Serial: ${this.device.serialNumber || 'Unknown'}`, 'info');
        this.log(`Vendor ID: 0x${this.device.vendorId.toString(16).padStart(4, '0')}`, 'info');
        this.log(`Product ID: 0x${this.device.productId.toString(16).padStart(4, '0')}`, 'info');
    }

    // Update status
    updateStatus(status, text) {
        this.elements.status.className = `status-badge ${status}`;
        this.elements.status.textContent = text;
    }

    // Log message
    log(message, type = 'info') {
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        const time = new Date().toLocaleTimeString();
        entry.textContent = `[${time}] ${message}`;
        
        this.elements.logConsole.appendChild(entry);
        this.elements.logConsole.scrollTop = this.elements.logConsole.scrollHeight;
    }

    // Send data (for future use)
    async sendData(data) {
        if (!this.connection) throw new Error('Not connected');
        return await this.device.transferOut(this.connection.outEndpoint, data);
    }

    // Receive data (for future use)
    async receiveData(length = 64) {
        if (!this.connection) throw new Error('Not connected');
        return await this.device.transferIn(this.connection.inEndpoint, length);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new WebADB();
});
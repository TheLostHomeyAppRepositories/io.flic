"use strict";

const Homey = require('homey');
const crypto = require('crypto');

const ICON_NAMES = [
    'switch', 'light', 'button', 'alarm', 'lock', 'door', 'icon2',
    'window_open', 'motion', 'blinds', 'curtains', 'garage', 'tv',
    'hifi', 'sensor', 'thermostat', 'radiator', 'fan', 'electricity',
    'water', 'sensor2', 'coffee_maker', 'kettle',
];

class FlicDriver extends Homey.Driver {

    async onInit() {
        try {
            this._ClickTrigger = this.homey.flow.getDeviceTriggerCard('tclick');
            this._DClickTrigger = this.homey.flow.getDeviceTriggerCard('tdclick');
            this._HClickTrigger = this.homey.flow.getDeviceTriggerCard('thclick');

            const id = this.homey.env.WEBHOOK_ID;
            const secret = this.homey.env.WEBHOOK_SECRET;
            let webhook_id = await this.homey.settings.get('webhook_id');
            if (webhook_id) {
                this.log(`Webhook ID: ${webhook_id}`);
            } else {
                webhook_id = crypto.randomBytes(8).toString('hex');
                this.log('Created new webhook ID');
                await this.homey.settings.set('webhook_id', webhook_id);
            }

            if (id && secret) {
                const myWebhook = await this.homey.cloud.createWebhook(id, secret, {"id": webhook_id, "$key": webhook_id});
                const devices = await this.getDevices();
                for (const device of devices) {
                    await device.unsetWarning();
                }

                myWebhook.on('message', async args => {
                    try {
                        const query = args && args.query;
                        const headers = args && args.headers;
                        const flicId = query && query.flic;
                        const action = query && query.action;
                        if (flicId === undefined || flicId === null || !['click', 'dclick', 'hclick'].includes(action)) {
                            this.log('Ignoring Flic webhook with missing device ID or unsupported action');
                            return;
                        }

                        const devices = await this.getDevices();
                        const deviceInstance = devices.find(device => String(device.getData().id) === String(flicId));
                        if (!deviceInstance) return;

                        await deviceInstance.activation(args);

                        const batteryHeader = headers && headers['button-battery-level'];
                        if (batteryHeader !== undefined && batteryHeader !== null && batteryHeader !== '') {
                            const batteryValue = typeof batteryHeader === 'string' || typeof batteryHeader === 'number'
                                ? Number(batteryHeader)
                                : NaN;
                            if (Number.isFinite(batteryValue) && batteryValue >= 0 && batteryValue <= 100) {
                                await deviceInstance.setCapabilityValue('measure_battery', batteryValue);
                            } else {
                                this.error(new Error(`Ignoring invalid Flic battery level: ${batteryHeader}`));
                            }
                        }

                        const flicName = headers && headers['button-name'];
                        if (typeof flicName === 'string' && flicName.length > 0) {
                            await deviceInstance.setSettings({ flicname: flicName });
                        }

                        await deviceInstance.unsetWarning();
                    } catch (error) {
                        this.error(error);
                    }
                });
            } else {
                this.log('PENDING WEBHOOK DATA');
                await this.homey.notifications.createNotification({
                    excerpt: 'Flic webhook is not configured. Contact the app developer.'
                });

                const devices = await this.getDevices();
                for (const device of devices) {
                    await device.setWarning('Flic webhook is not configured. Contact the app developer.');
                }
            }

        } catch (error) {
            this.error(error);
            throw error;
        }
    }

    async triggerClick(device) {
        await this._ClickTrigger.trigger(device);
        return this;
    }

    async triggerDoubleClick(device) {
        await this._DClickTrigger.trigger(device);
        return this;
    }

    async triggerHoldClick(device) {
        await this._HClickTrigger.trigger(device);
        return this;
    }

    async onPairListDevices() {
        const existingDevices = await this.getDevices();
        let number = 1;
        if (existingDevices.length > 0) {
            const ids = existingDevices
                .map(device => Number(device.getData().id))
                .filter(Number.isFinite);
            number = ids.length > 0 ? Math.max(...ids) + 1 : existingDevices.length + 1;
        }
        const name = `Flic${number}`;
        return [{
            name,
            data: {
                id: number,
                name,
            }
        }];
    }

    onPair(session) {
        let pairingDevice;
        session.setHandler('list_devices', async () => {
            if (!pairingDevice) {
                const devices = await this.onPairListDevices();
                pairingDevice = devices[0];
            }
            return pairingDevice ? [pairingDevice] : [];
        });

        session.setHandler('getIcons', async () => {
            return ICON_NAMES.map(getIconNameAndLocation);
        });

        session.setHandler('setIcon', async data => {
            const iconLocation = data && data.icon && data.icon.location;
            if (!pairingDevice || !ICON_NAMES.some(name => `${name}.svg` === iconLocation)) {
                throw new Error('Invalid Flic icon selection during pairing');
            }

            pairingDevice.data.icon = iconLocation;
            pairingDevice.icon = `/app/${this.homey.manifest.id}/drivers/flic/assets/${iconLocation}`;
            this.log(`Pairing device: ${JSON.stringify(pairingDevice)}`);
            return pairingDevice;
        });

        session.setHandler('getPairingDevice', async () => pairingDevice);
    }

}

function getIconNameAndLocation( name ) {
	return {
		"name": name,
		"location": name + ".svg"
	}
};

module.exports = FlicDriver;
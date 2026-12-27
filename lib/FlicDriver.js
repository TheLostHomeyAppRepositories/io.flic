"use strict";

const Homey = require('homey');
const crypto = require('crypto');

class FlicDriver extends Homey.Driver {

    async onInit() {
        try {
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
                myWebhook.on('message', async args => {
                    const flicId = args?.query?.flic;
                    if (flicId == null) return;

                    const devices = await this.getDevices();
                    const deviceInstance = devices.find(device => String(device.getData().id) === String(flicId));
                    if (!deviceInstance) return;

                    await deviceInstance.activation(args);

                    const batteryValue = Number(args?.headers?.['button-battery-level']);
                    if (Number.isFinite(batteryValue)) {
                        await deviceInstance.setCapabilityValue('measure_battery', batteryValue);
                    }

                    const flicName = args?.headers?.['button-name'];
                    if (typeof flicName === 'string' && flicName.length > 0) {
                        await deviceInstance.setSettings({ flicname: flicName });
                    }

                    await deviceInstance.unsetWarning();
                });
            } else {
                this.log('PENDING WEBHOOK DATA');
                await this.homey.notifications.createNotification({
                    excerpt: 'Flic APP needs configuration'
                });

                const devices = await this.getDevices();
                for (const device of devices) {
                    await device.setWarning('Configure Webhook on App Settings');
                }
            }

            this._ClickTrigger = this.homey.flow.getDeviceTriggerCard('tclick');
            this._DClickTrigger = this.homey.flow.getDeviceTriggerCard('tdclick');
            this._HClickTrigger = this.homey.flow.getDeviceTriggerCard('thclick');
        } catch (error) {
            this.error(error);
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
        const pairingDevice = {
            name: 'Flic',
            data: {},
        };

        session.setHandler('list_devices', async () => {
            const devices = await this.onPairListDevices();
            if (devices.length > 0) {
                Object.assign(pairingDevice, devices[0]);
            }
            return devices;
        });

        session.setHandler('getIcons', async () => {
            return [
              getIconNameAndLocation('switch'),
              getIconNameAndLocation('light'),
              getIconNameAndLocation('button'),
              getIconNameAndLocation('alarm'),
              getIconNameAndLocation('lock'),
              getIconNameAndLocation('door'),
              getIconNameAndLocation('icon2'),
              getIconNameAndLocation('window_open'),
              getIconNameAndLocation('motion'),
              getIconNameAndLocation('blinds'),
              getIconNameAndLocation('curtains'),
              getIconNameAndLocation('garage'),
              getIconNameAndLocation('tv'),
              getIconNameAndLocation('hifi'),
              getIconNameAndLocation('sensor'),
              getIconNameAndLocation('thermostat'),
              getIconNameAndLocation('radiator'),
              getIconNameAndLocation('fan'),
              getIconNameAndLocation('electricity'),
              getIconNameAndLocation('water'),
              getIconNameAndLocation('sensor2'),
              getIconNameAndLocation('coffee_maker'),
              getIconNameAndLocation('kettle'),
            ];
        });

        session.setHandler('setIcon', async data => {
            pairingDevice.data.icon = data.icon.location;
            pairingDevice.icon = `/app/io.flic/drivers/flic/assets/${data.icon.location}`;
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
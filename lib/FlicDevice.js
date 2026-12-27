'use strict';

const Homey = require('homey');

class FlicDevice extends Homey.Device {

    async onAdded(){
        try {
            this.log('Adding New Flic Device');
            const id = this.homey.env.WEBHOOK_ID;
            const secret = this.homey.env.WEBHOOK_SECRET;
            const webhookId = await this.homey.settings.get('webhook_id');
            const device = this.getData();
            if (id && secret && webhookId) {
                const url = `https://webhooks.athom.com/webhook/${id}/?id=${webhookId}&`;
                await this.setSettings({
                    clickurl: url + 'action=click&flic=' + device.id,
                    dclickurl: url + 'action=dclick&flic=' + device.id,
                    hclickurl: url + 'action=hclick&flic=' + device.id
                });
                await this.unsetWarning();
            } else {
                await this.setWarning('Flic webhook is not configured. Contact the app developer.');
            }
        } catch (error) {
            this.error(error);
            throw error;
        }
    }

    onInit() {
        this.registerCapabilityListener('click', this.onCapabilityClick.bind(this));
        this.registerCapabilityListener('dclick', this.onCapabilityDoubleClick.bind(this));
        this.registerCapabilityListener('hclick', this.onCapabilityHoldClick.bind(this));
    }

    async activation(data) {
        const action = data && data.query && data.query.action;
        if (action === 'click') {
            await this.onCapabilityClick();
        } else if (action === 'dclick') {
            await this.onCapabilityDoubleClick();
        } else if (action === 'hclick') {
            await this.onCapabilityHoldClick();
        }
    }

    async onCapabilityClick() {
        const settings = this.getSettings();
        if (settings.clickon === true) {
            await this.driver.triggerClick(this);
        }
    }

    async onCapabilityDoubleClick() {
        const settings = this.getSettings();
        if (settings.dclickon === true) {
            await this.driver.triggerDoubleClick(this);
        }
    }

    async onCapabilityHoldClick() {
        const settings = this.getSettings();
        if (settings.hclickon === true) {
            await this.driver.triggerHoldClick(this);
        }
    }

    async onSettings({ newSettings, changedKeys }) {
        if (!changedKeys || !changedKeys.includes('uiselection')) return;

        const selected = newSettings.uiselection || 'none';
        await Promise.all([
            this.setCapabilityOptions('click', { uiQuickAction: selected === 'click' }),
            this.setCapabilityOptions('dclick', { uiQuickAction: selected === 'dclick' }),
            this.setCapabilityOptions('hclick', { uiQuickAction: selected === 'hclick' }),
        ]);
    }

}

module.exports = FlicDevice;

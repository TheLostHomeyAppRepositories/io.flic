'use strict';

const Homey = require('homey');

class FlicDevice extends Homey.Device {

    async onAdded(){
        try {
            this.log('Adding New Flic Device');
            const id = this.homey.env.WEBHOOK_ID;
            const webhookId = await this.homey.settings.get('webhook_id');
            const device = this.getData();
            if (id && webhookId) {
                const url = `https://webhooks.athom.com/webhook/${id}/?id=${webhookId}&`;
                await this.setSettings({
                    'clickurl': url + "action=click&flic=" + device.id,
                    'dclickurl' : url + "action=dclick&flic=" + device.id,
                    'hclickurl' : url + "action=hclick&flic=" + device.id
                });
                await this.unsetWarning();
            } else {
                await this.setWarning('Configure Webhook on App Settings');
            }
        } catch (error) {
            this.error(error);
        }
    }

    async onInit() {
        await this.unsetWarning();
        this.registerCapabilityListener('click', this.onCapabilityClick.bind(this));
        this.registerCapabilityListener('dclick', this.onCapabilityDoubleClick.bind(this));
        this.registerCapabilityListener('hclick', this.onCapabilityHoldClick.bind(this));
    }

    async activation(data){
        try{
            const action = data?.query?.action;
            if (action == "click"){
                await this.onCapabilityClick();
            } else if (action == "dclick"){
                await this.onCapabilityDoubleClick();
            } else if (action == "hclick"){
                await this.onCapabilityHoldClick();
            }
        }catch (err) {
            throw new Error(err);
        }
    }

    async onCapabilityClick (value, opts){
        try{
            const settings = this.getSettings()
            if(settings.clickon == true){
                await this.driver.triggerClick(this)
            }
        }catch (err) {
            throw new Error(err);
        }
    } 
    async onCapabilityDoubleClick (value, opts){
        try{
            const settings = this.getSettings()
            if(settings.dclickon == true){
                await this.driver.triggerDoubleClick(this)
            }
        }catch (err) {
            throw new Error(err);
        }
    } 
    async onCapabilityHoldClick (value, opts){
        try{
            const settings = this.getSettings()
            if(settings.hclickon == true){
                await this.driver.triggerHoldClick(this)
            }
        }catch (err) {
            throw new Error(err);
        }
    } 

    async onSettings({ oldSettings, newSettings, changedKeys }) {
        try{
            if (!changedKeys?.includes('uiselection')) return;

            const selected = newSettings.uiselection || 'none';
            await Promise.all([
                this.setCapabilityOptions('click', { uiQuickAction: selected === 'click' }),
                this.setCapabilityOptions('dclick', { uiQuickAction: selected === 'dclick' }),
                this.setCapabilityOptions('hclick', { uiQuickAction: selected === 'hclick' }),
            ]);

        }catch (err) {
            throw new Error(err);   
        }
    }

}

module.exports = FlicDevice;

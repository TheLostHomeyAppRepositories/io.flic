'use strict';

const Homey = require('homey');


class Flic extends Homey.App {
    async onInit() {
        this.log(`Successfully init Flic version: ${this.homey.manifest.version}`);
    }
}


module.exports = Flic;

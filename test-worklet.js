const fs = require('fs');
const assert = require('assert');
const options = {
    processorOptions: {
        color: 'pink',
        enableAutoMatch: 'true',
        targetFreq: 6000,
        wasmModule: new WebAssembly.Module(fs.readFileSync('noise-generator.wasm'))
    }
};
// Polyfill global for the worklet
global.sampleRate = 44100;
global.AudioWorkletProcessor = class {
    constructor() {
        this.port = { onmessage: null };
    }
};
let registeredProcessor;
global.registerProcessor = (name, processorClass) => {
    assert.strictEqual(name, 'noise-processor');
    registeredProcessor = processorClass;
};

const workletCode = fs.readFileSync('noise-processor.js', 'utf8');
eval(workletCode);

assert.ok(registeredProcessor, 'AudioWorklet processor should register');
const processor = new registeredProcessor(options);
const channelL = new Float32Array(128);
const channelR = new Float32Array(128);
processor.process([], [[channelL, channelR]], {});
assert.ok(channelL.every(Number.isFinite) && channelR.every(Number.isFinite), 'WASM output should be finite');
assert.ok(channelL.some(value => value !== 0) && channelR.some(value => value !== 0), 'WASM output should contain audio');
console.log("✅ WASM output is finite and non-silent.");

// Now test JS fallback
options.processorOptions.wasmModule = null;
const processorJS = new registeredProcessor(options);
const channelLJS = new Float32Array(128);
const channelRJS = new Float32Array(128);
processorJS.process([], [[channelLJS, channelRJS]], {});
assert.ok(channelLJS.every(Number.isFinite) && channelRJS.every(Number.isFinite), 'Fallback output should be finite');
assert.ok(channelLJS.some(value => value !== 0) && channelRJS.some(value => value !== 0), 'Fallback output should contain audio');
console.log("✅ JavaScript fallback output is finite and non-silent.");

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {AudioContext} = require('web-audio-test-api');

const AudioEngine = require('../src/AudioEngine');

test('AudioEngine', () => {
    const audioEngine = new AudioEngine(new AudioContext());

    assert.deepEqual(audioEngine.inputNode.toJSON(), {
        gain: {
            inputs: [],
            value: 1
        },
        inputs: [],
        name: 'GainNode'
    }, 'JSON Representation of inputNode');
});

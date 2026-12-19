const {describe, test, beforeEach, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const {AudioContext} = require('web-audio-test-api');

const AudioEngine = require('../src/AudioEngine');

describe('SoundPlayer', () => {
    let audioContext;
    let audioEngine;
    let soundPlayer;

    const help = {
        get engineInputs () {
            return audioEngine.inputNode.toJSON().inputs;
        }
    };

    beforeEach(() => {
        audioContext = new AudioContext();
        audioEngine = new AudioEngine(audioContext);
        // sound will be 0.2 seconds long
        audioContext.DECODE_AUDIO_DATA_RESULT = audioContext.createBuffer(2, 8820, 44100);
        audioContext.DECODE_AUDIO_DATA_FAILED = false;
        const data = new Uint8Array(0);
        return audioEngine.decodeSoundPlayer({data}).then(result => {
            soundPlayer = result;
        });
    });

    afterEach(() => {
        soundPlayer.dispose();
        soundPlayer = null;
        audioEngine = null;
        audioContext.$reset();
        audioContext = null;
    });

    test('play initializes and creates source node', () => {
        assert.equal(soundPlayer.initialized, false, 'not yet initialized');
        soundPlayer.play();
        assert.equal(soundPlayer.initialized, true, 'now is initialized');
        assert.deepEqual(soundPlayer.outputNode.toJSON(), {
            buffer: audioContext.DECODE_AUDIO_DATA_RESULT.toJSON(),
            inputs: [],
            loop: false,
            loopEnd: 0,
            loopStart: 0,
            name: 'AudioBufferSourceNode',
            playbackRate: {
                inputs: [],
                value: 1
            }
        });
    });

    test('connect', () => {
        soundPlayer.play();
        soundPlayer.connect(audioEngine);
        assert.deepEqual(help.engineInputs, [
            soundPlayer.outputNode.toJSON()
        ], 'output node connects to input node');
    });

    test('stop decay', () => {
        soundPlayer.play();
        soundPlayer.connect(audioEngine);
        const outputNode = soundPlayer.outputNode;

        audioContext.$processTo(0);
        soundPlayer.stop();
        assert.equal(soundPlayer.outputNode, null, 'nullify outputNode immediately (taken sound is stopping)');
        assert.deepEqual(help.engineInputs, [{
            name: 'GainNode',
            gain: {
                value: 1,
                inputs: []
            },
            inputs: [outputNode.toJSON()]
        }], 'output node connects to gain node to input node');

        audioContext.$processTo(audioEngine.DECAY_DURATION / 2);
        assert.equal(outputNode.$state, 'PLAYING');

        audioContext.$processTo(audioEngine.DECAY_DURATION + 0.001);
        assert.deepEqual(help.engineInputs, [{
            name: 'GainNode',
            gain: {
                value: 0,
                inputs: []
            },
            inputs: [outputNode.toJSON()]
        }], 'output node connects to gain node to input node decayed');

        assert.equal(outputNode.$state, 'FINISHED');
    });

    test('play while playing debounces', () => {
        const log = [];
        soundPlayer.connect(audioEngine);
        soundPlayer.play();
        assert.equal(soundPlayer.isStarting, true, 'player.isStarting');
        const originalNode = soundPlayer.outputNode;
        // the second play should still "finish" this play
        soundPlayer.finished().then(() => log.push('finished first'));
        soundPlayer.play();
        soundPlayer.finished().then(() => log.push('finished second'));
        soundPlayer.play();
        soundPlayer.finished().then(() => log.push('finished third'));
        soundPlayer.play();
        assert.equal(originalNode, soundPlayer.outputNode, 'same output node');
        assert.equal(soundPlayer.outputNode.$state, 'PLAYING');
        return Promise.resolve().then(() => {
            assert.deepEqual(log, ['finished first', 'finished second', 'finished third'], 'finished in order');

            // fast forward to one ms before decay time
            audioContext.$processTo(audioEngine.DECAY_DURATION - 0.001);
            soundPlayer.play();

            assert.equal(originalNode, soundPlayer.outputNode, 'same output node');

            // now at DECAY_DURATION, we should meet a new player as the old one is taken/stopped
            audioContext.$processTo(audioEngine.DECAY_DURATION);

            assert.equal(soundPlayer.isStarting, false, 'player.isStarting now false');

            soundPlayer.play();
            assert.notEqual(originalNode, soundPlayer.outputNode, 'New output node');
        });
    });

    test('play while playing', () => {
        const log = [];
        soundPlayer.play();
        soundPlayer.finished().then(() => log.push('play 1 finished'));
        soundPlayer.connect(audioEngine);
        const firstPlayNode = soundPlayer.outputNode;

        // go past debounce time and play again
        audioContext.$processTo(audioEngine.DECAY_DURATION);

        return Promise.resolve()
            .then(() => {
                assert.equal(soundPlayer.outputNode.$state, 'PLAYING');

                soundPlayer.play();
                soundPlayer.finished().then(() => log.push('play 2 finished'));

                // wait for a micro-task loop to fire our previous events
                return Promise.resolve();
            })
            .then(() => {
                assert.equal(log[0], 'play 1 finished');
                assert.notEqual(soundPlayer.outputNode, firstPlayNode, 'created new player node');

                assert.equal(help.engineInputs.length, 2, 'there should be 2 players connected');
                assert.equal(firstPlayNode.$state, 'PLAYING');
                assert.equal(soundPlayer.outputNode.$state, 'PLAYING');
                assert.equal(help.engineInputs[0].gain.value, 1, 'old sound connectect to gain node with volume 1');

                const {currentTime} = audioContext;
                audioContext.$processTo(currentTime + audioEngine.DECAY_WAIT + 0.001);
                assert.notEqual(help.engineInputs[0].gain.value, 1,
                    'old sound connected to gain node which will fade');

                audioContext.$processTo(currentTime + audioEngine.DECAY_WAIT + audioEngine.DECAY_DURATION + 0.001);
                assert.equal(soundPlayer.outputNode.$state, 'PLAYING');
                assert.equal(firstPlayNode.$state, 'FINISHED');

                assert.equal(help.engineInputs[0].gain.value, 0, 'faded old sound to 0');

                assert.equal(log.length, 1);
                audioContext.$processTo(currentTime + audioEngine.DECAY_WAIT + audioEngine.DECAY_DURATION + 0.3);

                // wait for a micro-task loop to fire our previous events
                return Promise.resolve();
            })
            .then(() => {
                assert.equal(log[1], 'play 2 finished');
                assert.equal(help.engineInputs.length, 1, 'old sound disconneted itself after done');
                assert.equal(log.length, 2);
            });
    });
});

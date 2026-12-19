const {describe, test} = require('node:test');
const assert = require('node:assert/strict');

const PanEffect = require('../../src/effects/PanEffect');
const PitchEffect = require('../../src/effects/PitchEffect');
const VolumeEffect = require('../../src/effects/VolumeEffect');

const AudioEngine = require('../__mocks__/AudioEngine');
const AudioTarget = require('../__mocks__/AudioTarget');

const testEffect = (EffectClass, effectDepth) => {
    describe(EffectClass.name, () => {
        test('methods', () => {
            assert.ok(
                'DEFAULT_VALUE' in EffectClass.prototype,
                'has DEFAULT_VALUE'
            );
            assert.equal(typeof EffectClass.prototype.initialize, 'function', 'has initialize');
            assert.equal(typeof EffectClass.prototype.set, 'function', 'has set');
            assert.equal(typeof EffectClass.prototype.update, 'function', 'has update');
            assert.equal(typeof EffectClass.prototype.clear, 'function', 'has clear');
            assert.equal(typeof EffectClass.prototype.connect, 'function', 'has connect');
            assert.equal(typeof EffectClass.prototype.dispose, 'function', 'has dispose');
        });

        test('connect', () => {
            const engine = new AudioEngine();
            const target = new AudioTarget();
            let effect = new EffectClass(engine, target, null);

            target.inputNode._test('stall', 'message does not move');
            assert.equal(target.inputNode._result().depth, 0, 'message not sent');
            assert.ok(!engine.inputNode._result(), 'message not received');
            assert.ok(!engine.inputNode.connected, 'engine not connected');

            effect.dispose();
            effect = new EffectClass(engine, target, null);
            const effect2 = new EffectClass(engine, target, effect);
            effect2.connect(engine);
            effect.connect(effect2);

            target.inputNode._test('move', 'message does move');
            assert.ok(!target.inputNode._result(), 'message sent');
            assert.equal(engine.inputNode._result().depth, 1, 'message received');
            assert.ok(engine.inputNode.connectedFrom.length, 'engine connected');
        });

        test('lifecycle', () => {
            const engine = new AudioEngine();
            const target = new AudioTarget();
            const effect = new EffectClass(engine, target, null);
            const effect2 = new EffectClass(engine, target, effect);

            target.inputNode._test('stall', 'message does not move');
            assert.equal(target.inputNode._result().depth, 0, 'message not sent');
            assert.ok(!engine.inputNode._result(), 'message not received');
            assert.ok(!engine.inputNode.connected, 'engine not connected');

            effect2.connect(engine);
            effect.connect(effect2);

            target.inputNode._test('move', 'message does move');
            assert.ok(!target.inputNode._result(), 'message sent');
            assert.equal(engine.inputNode._result().depth, 1, 'message received');
            assert.ok(engine.inputNode.connectedFrom.length, 'engine connected');

            effect.set(effect.DEFAULT_VALUE - 1);

            target.inputNode._test('move', 'message does move');
            assert.ok(!target.inputNode._result(), 'message sent');
            assert.equal(engine.inputNode._result().depth, 1 + effectDepth, 'message received');
            assert.ok(engine.inputNode.connectedFrom.length, 'engine connected');

            effect2.set(effect2.DEFAULT_VALUE - 1);

            target.inputNode._test('move', 'message does move');
            assert.ok(!target.inputNode._result(), 'message sent');
            assert.equal(engine.inputNode._result().depth, 1 + (2 * effectDepth), 'message received');
            assert.ok(engine.inputNode.connectedFrom.length, 'engine connected');

            effect.clear();

            target.inputNode._test('move', 'message does move');
            assert.ok(!target.inputNode._result(), 'message sent');
            assert.equal(engine.inputNode._result().depth, 1 + effectDepth, 'message received');
            assert.ok(engine.inputNode.connectedFrom.length, 'engine connected');

            effect2.clear();

            target.inputNode._test('move', 'message does move');
            assert.ok(!target.inputNode._result(), 'message sent');
            assert.equal(engine.inputNode._result().depth, 1, 'message received');
            assert.ok(engine.inputNode.connectedFrom.length, 'engine connected');
        });

        test('_set not called if value does not change', () => {
            const engine = new AudioEngine();
            const target = new AudioTarget();
            const effect = new EffectClass(engine, target, null);

            let setCalledTimes = 0;
            const originalSet = effect._set;
            effect._set = function (newValue) {
                setCalledTimes++;
                return originalSet.call(this, newValue);
            };

            effect.set(effect.DEFAULT_VALUE);
            effect.set(effect.DEFAULT_VALUE);
            effect.set(effect.DEFAULT_VALUE);
            assert.equal(setCalledTimes, 0);

            effect.set(108);
            assert.equal(setCalledTimes, 1);
            effect.set(108);
            effect.set(108);
            effect.set(108);
            assert.equal(setCalledTimes, 1);

            effect.set(-1);
            assert.equal(setCalledTimes, 2);
            effect.set(-1);
            effect.set(-1);
            assert.equal(setCalledTimes, 2);
        });
    });
};

testEffect(PanEffect, 3);
testEffect(PitchEffect, 0);
testEffect(VolumeEffect, 1);

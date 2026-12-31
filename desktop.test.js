'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { clamp, evaluateExpression, getParentPath, getExplorerEntries } = require('./desktop.js');

test('clamp değeri aralık içinde sınırlar', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-2, 0, 10), 0);
  assert.equal(clamp(12, 0, 10), 10);
  assert.equal(clamp(5, 10, 0), 10);
});

test('evaluateExpression toplama yapar', () => {
  assert.equal(evaluateExpression('2+3'), 5);
});

test('evaluateExpression çıkarma yapar', () => {
  assert.equal(evaluateExpression('10-4'), 6);
});

test('evaluateExpression çarpma yapar', () => {
  assert.equal(evaluateExpression('6*7'), 42);
});

test('evaluateExpression bölme yapar', () => {
  assert.equal(evaluateExpression('8/2'), 4);
});

test('evaluateExpression işlem önceliğini korur', () => {
  assert.equal(evaluateExpression('2+3*4'), 14);
});

test('evaluateExpression parantez destekler', () => {
  assert.equal(evaluateExpression('(2+3)*4'), 20);
});

test('evaluateExpression tekli eksi destekler', () => {
  assert.equal(evaluateExpression('-2*3+10'), 4);
});

test('evaluateExpression ondalık sonuçları yuvarlar', () => {
  assert.equal(evaluateExpression('0.1+0.2'), 0.3);
});

test('evaluateExpression Unicode operatörlerini destekler', () => {
  assert.equal(evaluateExpression('6×7'), 42);
  assert.equal(evaluateExpression('8÷2'), 4);
  assert.equal(evaluateExpression('5−2'), 3);
});

test('evaluateExpression boşlukları yok sayar', () => {
  assert.equal(evaluateExpression(' 12 + 3 * 2 '), 18);
});

test('evaluateExpression sıfıra bölmeyi reddeder', () => {
  assert.throws(() => evaluateExpression('10/0'), /Sıfıra bölme/);
  assert.throws(() => evaluateExpression('10/(2-2)'), /Sıfıra bölme/);
});

test('evaluateExpression geçersiz ifadeleri reddeder', () => {
  assert.throws(() => evaluateExpression(''), /Geçersiz ifade/);
  assert.throws(() => evaluateExpression('2++'), /Geçersiz ifade/);
  assert.throws(() => evaluateExpression('2(3)'), /Geçersiz ifade/);
});

test('evaluateExpression bozuk ondalıkları reddeder', () => {
  assert.throws(() => evaluateExpression('1..2'), /Geçersiz ifade/);
  assert.throws(() => evaluateExpression('1.2.3'), /Geçersiz ifade/);
});

test('evaluateExpression eşleşmeyen parantezi reddeder', () => {
  assert.throws(() => evaluateExpression('(2+3'), /Geçersiz ifade/);
  assert.throws(() => evaluateExpression('2+3)'), /Geçersiz ifade/);
});

test('getParentPath kök yolu korur', () => {
  assert.equal(getParentPath('/'), '/');
  assert.equal(getParentPath(''), '/');
});

test('getParentPath üst yolu bulur', () => {
  assert.equal(getParentPath('/Belgeler'), '/');
  assert.equal(getParentPath('/Belgeler/projeler'), '/Belgeler');
});

test('getExplorerEntries kök dizini listeler', () => {
  const entries = getExplorerEntries('/');
  assert.equal(entries.length, 3);
  assert.equal(entries[0].name, 'Belgeler');
});

test('getExplorerEntries bilinmeyen yolu boş listeler', () => {
  assert.deepEqual(getExplorerEntries('/Bilinmeyen'), []);
});

test('getExplorerEntries kopya kayıtlar döndürür', () => {
  const entries = getExplorerEntries('/');
  entries[0].name = 'Değiştirildi';
  assert.equal(getExplorerEntries('/')[0].name, 'Belgeler');
});

test('desktop.html gerekli dosyaları ve pencereleri içerir', () => {
  const html = fs.readFileSync(path.join(__dirname, 'desktop.html'), 'utf8');
  assert.match(html, /href="desktop\.css"/);
  assert.match(html, /src="desktop\.js"/);
  assert.match(html, /data-app="notepad"/);
  assert.match(html, /data-app="calculator"/);
  assert.match(html, /data-app="explorer"/);
});

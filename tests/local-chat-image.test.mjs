import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

const source = readFileSync(new URL('../local-chat/chat.js', import.meta.url), 'utf8');
function setup() {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {value:'', textContent:'', addEventListener() {}});
    return elements.get(id);
  }
  const context = createContext({
    location: new URL('https://deescproto.com/local-chat/'), URLSearchParams, TextEncoder,
    document: { getElementById:element, querySelectorAll:() => [] },
    window: { top:{}, self:{} }, calls:[]
  });
  runInContext(source, context);
  return { context, element };
}

test('direct image requests route to the renderer and text requests stay in chat', () => {
  const {context} = setup();
  const classify = prompt => runInContext('requestsPicture(' + JSON.stringify(prompt) + ')', context);
  for (const prompt of [
    'generate me a realistic image of a fish',
    'Can you please create a watercolor portrait of my dog?',
    'Draw a cat.', "I'd like a picture of a lighthouse.",
    'Generate an image of a number on a sign.'
  ]) assert.equal(classify(prompt), true, prompt);
  for (const prompt of [
    'How do I generate a realistic image of a fish?', 'Explain how cameras work.',
    'Write a prompt to generate an image of a fish.', 'Create an image-generation prompt for a fish.',
    'Generate an image caption', 'Create a photo editing app', 'Draw a comparison between the two',
    'Draw a cat in ASCII', 'Give me a link to a picture of a fish', 'What color are trout?'
  ]) assert.equal(classify(prompt), false, prompt);
});

test('image job uses only its prompt and preserves the selected text model, effort and chat history', async () => {
  const {context, element} = setup();
  runInContext(`
    model = 'nemo';
    role = 'guest';
    const renderer = 'qwen-image-2.1-turbo-uncensored';
    catalog = new Map([
      ['nemo', {id:'nemo', name:'NemoChonk', kind:'chat', levels:{off:'Off', max:'Max'}}],
      [renderer, {id:renderer, name:'Qwen Image', kind:'image', levels:{}}]
    ]);
    historyList = [{role:'user', content:'Earlier question'}, {role:'assistant', content:'Earlier answer'}];
    busy = fit = scroll = clearPhoto = formatAnswer = () => {};
    message = () => ({parentNode:{querySelector:() => ({})}, querySelector:() => null});
    showGenerated = (_node, image) => calls.push({image});
    api = async (path, body) => {
      if (path === 'ask') {
        calls.push(body);
        return {id:'test'};
      }
      if (path === 'poll') {
        const image = calls.at(-1).model === renderer;
        return {done:true, state:'Done', text:image?'':'A trout.', image:image?'data:image/jpeg;base64,AAAA':undefined};
      }
    };
  `, context);
  const submit = async content => {
    element('prompt').value = content;
    await element('ask').onsubmit({preventDefault() {}});
  };
  element('effort').value = 'max';
  const fish = 'generate me a realistic image of a fish';
  await submit(fish);
  const [imageJob, render] = context.calls;
  assert.equal(imageJob.model, 'qwen-image-2.1-turbo-uncensored');
  assert.equal(imageJob.effort, 'off');
  assert.deepEqual(Array.from(imageJob.messages, m => m.content), [fish]);
  assert.ok(render.image.startsWith('data:image/'));
  await submit('What fish live in rivers?');
  const textJob = context.calls.at(-1);
  assert.equal(textJob.model, 'nemo');
  assert.equal(textJob.effort, 'max');
  assert.deepEqual(Array.from(textJob.messages, m => m.content), ['Earlier question','Earlier answer','What fish live in rivers?']);
});

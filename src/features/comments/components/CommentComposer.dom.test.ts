import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CommentComposer from './CommentComposer.vue';

const EmojiStub = {
  name: 'EmojiPickerButton',
  emits: ['pick'],
  template: '<button type="button" data-emoji-stub @click="$emit(\'pick\', \'🔥\')">emoji</button>',
};

function mountComposer(props: Record<string, unknown> = {}) {
  return mount(CommentComposer, {
    props: {
      viewerId: 'user_1',
      loginUrl: '/login',
      chapterNumbers: ['1', '2'],
      submitting: false,
      ...props,
    },
    global: { stubs: { EmojiPickerButton: EmojiStub } },
  });
}

describe('CommentComposer', () => {
  it('shows a login link instead of the form for guests', () => {
    const wrapper = mountComposer({ viewerId: null });
    expect(wrapper.find('[data-comment-composer]').exists()).toBe(false);
    expect(wrapper.get('a').attributes('href')).toBe('/login');
  });

  it('validates empty/overlong text and submits normalized body with chapter', async () => {
    const wrapper = mountComposer();
    const textarea = wrapper.get('textarea');
    const submit = wrapper.get('[data-comment-submit]');

    expect(submit.attributes('disabled')).toBeDefined();

    await textarea.setValue('   ');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.get('[data-composer-error]').text()).toBe(
      'Escribí un comentario antes de enviarlo.'
    );

    await textarea.setValue(`  gran arco  `);
    await wrapper.get('[data-chapter-select]').setValue('2');
    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('submit')).toEqual([[{ body: 'gran arco', favoriteChapter: '2' }]]);
    expect((textarea.element as HTMLTextAreaElement).value).toBe('  gran arco  ');

    await wrapper.setProps({ resetKey: 1 });
    expect((textarea.element as HTMLTextAreaElement).value).toBe('');
  });

  it('blocks over-limit text and shows the visible character counter', async () => {
    const wrapper = mountComposer();
    await wrapper.get('textarea').setValue('a'.repeat(501));
    expect(wrapper.get('[data-char-counter]').text()).toBe('501/500');
    expect(wrapper.get('[data-comment-submit]').attributes('disabled')).toBeDefined();
  });

  it('inserts picked emojis at the cursor and ignores chapter in minimal reply mode', async () => {
    const wrapper = mountComposer({
      minimal: true,
      submitLabel: 'Responder',
      showCancel: true,
      autoFocus: true,
    });
    expect(wrapper.find('[data-chapter-select]').exists()).toBe(false);

    const textarea = wrapper.get('textarea');
    await textarea.setValue('hola ');
    (textarea.element as HTMLTextAreaElement).setSelectionRange(5, 5);
    await wrapper.get('[data-emoji-stub]').trigger('click');
    expect((textarea.element as HTMLTextAreaElement).value).toBe('hola 🔥');

    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('submit')).toEqual([[{ body: 'hola 🔥', favoriteChapter: null }]]);

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Cancelar')!
      .trigger('click');
    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('exposes submitting and server error states, keeping the draft on error', async () => {
    const wrapper = mountComposer({
      submitting: true,
      error: 'Demasiados comentarios seguidos.',
    });
    expect(wrapper.get('[data-comment-submit]').text()).toContain('Publicando');
    expect(wrapper.get('[data-comment-submit]').attributes('disabled')).toBeDefined();
    expect(wrapper.get('[data-composer-error]').text()).toBe('Demasiados comentarios seguidos.');
    await wrapper.setProps({ submitting: false, error: '' });
    await wrapper.get('textarea').setValue('hola');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.find('[data-composer-error]').exists()).toBe(false);
  });

  it('clears the local error when typing again', async () => {
    const wrapper = mountComposer();
    await wrapper.get('form').trigger('submit');
    expect(wrapper.find('[data-composer-error]').exists()).toBe(true);
    await wrapper.get('textarea').setValue('hola');
    await wrapper.get('textarea').trigger('input');
    expect(wrapper.find('[data-composer-error]').exists()).toBe(false);
  });
});

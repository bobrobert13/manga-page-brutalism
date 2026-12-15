import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pickerProps = vi.hoisted(() => ({ current: null as Record<string, unknown> | null }));

vi.mock('@emoji-mart/data', () => ({ default: { categories: [] } }));
vi.mock('emoji-mart', () => ({
  Picker: class FakePicker {
    constructor(props: Record<string, unknown>) {
      pickerProps.current = props;
      const node = document.createElement('div');
      node.dataset.fakePicker = 'true';
      return node as unknown as FakePicker;
    }
  },
}));

import EmojiPickerButton from './EmojiPickerButton.vue';

describe('EmojiPickerButton', () => {
  beforeEach(() => {
    pickerProps.current = null;
  });

  it('mounts emoji-mart on open and emits the picked native emoji', async () => {
    const wrapper = mount(EmojiPickerButton, { attachTo: document.body });
    expect(wrapper.find('[data-emoji-popover]').exists()).toBe(false);

    await wrapper.get('[data-emoji-trigger]').trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-emoji-popover]').exists()).toBe(true);
    await vi.waitFor(() => {
      expect(wrapper.find('[data-fake-picker]').exists()).toBe(true);
    });
    expect(pickerProps.current?.locale).toBe('es');
    expect(pickerProps.current?.perLine).toBe(8);

    const onEmojiSelect = pickerProps.current?.onEmojiSelect as (emoji: {
      native?: string;
    }) => void;
    onEmojiSelect({ native: '🔥' });
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted('pick')).toEqual([['🔥']]);
    expect(wrapper.find('[data-emoji-popover]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('closes with Escape and restores focus to the trigger', async () => {
    const wrapper = mount(EmojiPickerButton, { attachTo: document.body });
    const trigger = wrapper.get('[data-emoji-trigger]');
    await trigger.trigger('click');
    await flushPromises();

    await wrapper.trigger('keydown', { key: 'Escape' });
    expect(wrapper.find('[data-emoji-popover]').exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    wrapper.unmount();
  });

  it('toggles closed when pressing the trigger again', async () => {
    const wrapper = mount(EmojiPickerButton, { attachTo: document.body });
    const trigger = wrapper.get('[data-emoji-trigger]');
    await trigger.trigger('click');
    await flushPromises();
    await trigger.trigger('click');
    expect(wrapper.find('[data-emoji-popover]').exists()).toBe(false);
    wrapper.unmount();
  });
});

<script lang="ts">
  import { untrack } from 'svelte';
  import { DEFAULT_AS, DEFAULT_TEXT_MORPH_OPTIONS, type TextMorphOptions } from '../lib/text-morph';
  import { MorphController } from '../lib/text-morph/controller';

  type Props = Omit<TextMorphOptions, "element"> & {
    text: string;
    class?: string;
    style?: string;
    as?: string;
  }

  let {
    text,
    locale = DEFAULT_TEXT_MORPH_OPTIONS.locale,
    duration = undefined,
    ease = undefined,
    debug = DEFAULT_TEXT_MORPH_OPTIONS.debug,
    willChange = undefined,
    suspendOffscreen = DEFAULT_TEXT_MORPH_OPTIONS.suspendOffscreen,
    disabled = DEFAULT_TEXT_MORPH_OPTIONS.disabled,
    respectReducedMotion = DEFAULT_TEXT_MORPH_OPTIONS.respectReducedMotion,
    onAnimationStart = undefined,
    onAnimationComplete = undefined,
    onAnimationCancel = undefined,
    plugins = undefined,
    as = DEFAULT_AS,
    ...props
  }: Props = $props();

  let containerRef = $state<HTMLElement>();
  const controller = new MorphController();

  const options = $derived({
    locale, duration, ease, debug, willChange,
    disabled, suspendOffscreen, respectReducedMotion, plugins,
    onAnimationStart, onAnimationComplete, onAnimationCancel,
  });

  $effect(() => {
    if (containerRef) {
      controller.attach(containerRef, untrack(() => options));

      return () => {
        controller.destroy();
      };
    }
  });

  $effect(() => {
    controller.configure(options);
  });

  $effect(() => {
    controller.update(text);
  });
</script>

<svelte:element this={as} bind:this={containerRef} {...props}>
</svelte:element>

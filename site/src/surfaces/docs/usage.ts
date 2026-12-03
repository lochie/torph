import type { FrameworkTab } from "@/components/framework-tabs";

// Here, not inline in the MDX: MDX strips the leading whitespace from every line of a JSX expression.
export const USAGE: FrameworkTab[] = [
  {
    name: "React",
    code: `import { TextMorph } from "torph/react";

export function Status({ saved }: { saved: boolean }) {
  return <TextMorph>{saved ? "Saved" : "Saving"}</TextMorph>;
}`,
    more: {
      note: "`useTextMorph` gives you a ref and an `update` function, for text you set yourself:",
      code: `import { useTextMorph } from "torph/react";

function Label() {
  const { ref, update } = useTextMorph({ duration: 400 });

  useEffect(() => {
    update("Hello World");
  }, []);

  return <div ref={ref} />;
}`,
    },
  },
  {
    name: "Vue",
    code: `<script setup>
import { ref } from "vue";
import { TextMorph } from "torph/vue";

const text = ref("Hello World");
</script>

<template>
  <TextMorph :text="text" />
</template>`,
  },
  {
    name: "Svelte",
    code: `<script>
  import { TextMorph } from "torph/svelte";

  let text = $state("Hello World");
</script>

<TextMorph {text} />`,
  },
  {
    name: "TypeScript",
    code: `import { TextMorph } from "torph";

const morph = new TextMorph({
  element: document.getElementById("status"),
});

morph.update("Hello World");`,
  },
];

import adapterNode from '@sveltejs/adapter-node';
import adapterStatic from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const isDemo = process.env.VITE_DEMO === '1';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: isDemo
      ? adapterStatic({
          pages: 'build-demo',
          assets: 'build-demo',
          fallback: 'index.html',
          strict: false
        })
      : adapterNode({
          out: 'build'
        }),
    alias: {
      $lib: 'src/lib'
    }
  }
};

export default config;

/// <reference types="vite/client" />

declare const __BUILD_ID__: string;

declare module '*.css' {
  const content: string;
  export default content;
}

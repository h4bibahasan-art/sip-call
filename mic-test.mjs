import { chromium } from 'playwright-core';
export async function launch(){
 return chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required','--no-sandbox','--use-file-for-fake-audio-capture=wakeup/wake.wav']});
}

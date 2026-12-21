import React from 'react';
import {Composition} from 'remotion';
import {LumiStory, LUMI_DURATION} from './Lumi';
import {CarPreview} from './CarPreview';
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Lumi" component={LumiStory} durationInFrames={LUMI_DURATION} fps={30} width={1080} height={1920} />
    <Composition id="CarPreview" component={CarPreview} durationInFrames={4} fps={30} width={1600} height={900} />
  </>
);

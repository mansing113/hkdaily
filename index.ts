import { registerRootComponent } from 'expo';

// 背景任務必須喺 module 頂層定義，所以要喺 App 之前 import
import './src/background';
import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

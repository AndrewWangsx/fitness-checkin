import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import CheckinScreen from './src/screens/CheckinScreen';
import HomeScreen from './src/screens/HomeScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import EditTodoScreen from './src/screens/EditTodoScreen';
import StatsScreen from './src/screens/StatsScreen';
import PlansScreen from './src/screens/PlansScreen';

const Stack = createStackNavigator();

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Checkin" component={CheckinScreen} />
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen
            name="Calendar"
            component={CalendarScreen}
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="EditTodo"
            component={EditTodoScreen}
            options={{ animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="Stats"
            component={StatsScreen}
            options={{ animation: 'slide_from_right' }}
          />
          <Stack.Screen
            name="Plans"
            component={PlansScreen}
            options={{ animation: 'slide_from_right' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </GestureHandlerRootView>
  );
}

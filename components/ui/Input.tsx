import { useState } from 'react';
import { Text, TextInput, TextInputProps, View } from 'react-native';

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
  variant?: 'light' | 'dark';
}

export function Input({
  label,
  error,
  variant = 'light',
  style,
  ...props
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const isDark = variant === 'dark';

  return (
    <View className="gap-2">
      <Text
        className={`text-xs font-semibold uppercase tracking-wider ${
          isDark ? 'text-style-muted' : 'text-style-muted'
        }`}
      >
        {label}
      </Text>
      <TextInput
        className={`rounded-xl border px-4 py-3.5 text-base ${
          isDark
            ? 'border-style-border bg-style-elevated text-style-text'
            : 'border-style-border bg-style-surface text-style-text'
        } ${focused ? 'border-style-periwinkle' : ''} ${error ? 'border-style-vermillion' : ''}`}
        placeholderTextColor={isDark ? '#6B6B6B' : '#9E9E9E'}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={style}
        {...props}
      />
      {error ? <Text className="text-sm text-style-vermillion">{error}</Text> : null}
    </View>
  );
}

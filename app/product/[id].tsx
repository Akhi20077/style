import { StatusBar } from 'expo-status-bar';
import { ProductDetailScreen } from '../../components/product/ProductDetailScreen';

export default function ProductRoute() {
  return (
    <>
      <StatusBar style="light" />
      <ProductDetailScreen />
    </>
  );
}

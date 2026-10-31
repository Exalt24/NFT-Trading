import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/listings.tsx'),
  route('nft/:tokenId', 'routes/nft.tsx'),
] satisfies RouteConfig;

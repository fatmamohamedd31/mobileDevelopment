/* Interactive map of the branch and the user (phone). Uses react-native-maps: Google Maps on Android,
   Apple Maps on iPhone (no key needed in Expo Go). The web version is BranchMap.web.tsx. */
import { useMemo } from 'react';
import MapView, { Marker } from 'react-native-maps';
import { regionFor, type LatLng } from '../../../utils/maps';

export const MAP_HEIGHT = 190;

export default function BranchMap({ branch, user, name }: { branch: LatLng; user: LatLng | null; name: string }) {
  const region = useMemo(() => regionFor(branch, user), [branch, user]);
  return (
    <MapView
      key={`${branch.latitude},${branch.longitude}`}
      style={{ height: MAP_HEIGHT, width: '100%' }}
      initialRegion={region}
      accessibilityLabel={`Map showing ${name}`}
      toolbarEnabled={false}
    >
      <Marker coordinate={branch} title={name} pinColor="#1D6B59" />
      {user ? <Marker coordinate={user} title="You" pinColor="#C47A57" /> : null}
    </MapView>
  );
}

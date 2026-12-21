Pod::Spec.new do |s|
  s.name           = 'BoardVideo'
  s.version        = '1.0.0'
  s.summary        = 'Pano slaytlarını müzikli videoya çevirir'
  s.description    = 'Görsellerden yumuşak geçişli mp4 üretir'
  s.license        = 'MIT'
  s.author         = 'GizRa35'
  s.homepage       = 'https://github.com/GizRa35'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end

cmake_minimum_required(VERSION 3.20)
project(LumenAudioCore LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_library(LumenAudio SHARED
    src/audio_core.cpp
)
target_include_directories(LumenAudio PRIVATE
    include
    third_party
)
target_compile_definitions(LumenAudio PRIVATE MINIAUDIO_IMPLEMENTATION)
target_link_libraries(LumenAudio PRIVATE ole32 winmm uuid shlwapi)
set_target_properties(LumenAudio PROPERTIES OUTPUT_NAME "LumenAudio")

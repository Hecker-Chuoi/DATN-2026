package com.datn.workservice.config;

import com.datn.workservice.service.progress.ProgressProperties;
import com.datn.workservice.service.progress.WorkloadProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties({ProgressProperties.class, WorkloadProperties.class})
public class ProgressConfig {
}

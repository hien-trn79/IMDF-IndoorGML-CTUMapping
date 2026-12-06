package com.example.backend_imdf_ctu.service.implement;

import com.example.backend_imdf_ctu.dto.request.AmenityRequest;
import com.example.backend_imdf_ctu.entity.*;
import com.example.backend_imdf_ctu.exception.BusinessException;
import com.example.backend_imdf_ctu.exception.ErrorCode;
import com.example.backend_imdf_ctu.mapper.AmenityMapper;
import com.example.backend_imdf_ctu.repository.*;
import com.example.backend_imdf_ctu.service.interfaces.AmenityService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AmenityServiceImpl implements AmenityService {

    private final AmenityRepository repository;
    private final AmenityMapper mapper;

    private final UnitRepository unitRepository;
    private final AmenityCategoryRepository amenityCategoryRepository;
    private final FeatureRepository featureRepository;
    private final LevelRepository levelRepository;

    @Override
    public List<Amenity> getAll(Integer unitLevelId) {
        return repository.findAllByLevelId(unitLevelId)
            .stream()
            .toList();
    }

    @Override
    public Amenity create(AmenityRequest request) {
        Level level = levelRepository.findById(request.getLevelId())
            .orElseThrow(() -> new RuntimeException("Level not found"));

        AmenityCategory category = amenityCategoryRepository.findById(request.getAmenityCategoryId())
                .orElseThrow(() -> new RuntimeException("Amenity category not found"));

        Feature feature;
        if (request.getFeatureId() != null) {
            feature = featureRepository.findById(request.getFeatureId())
                    .orElseThrow(() -> new RuntimeException("Feature not found"));
        } else {
            feature = new Feature();
            feature.setFeatureId(UUID.randomUUID());
            feature.setFeatureType("amenity");
            featureRepository.save(feature);
        }

        Unit unit;
        if (request.getUnitId() == null) unit = null;
        else unit = unitRepository.findById(request.getUnitId())
                .orElseThrow(() -> new RuntimeException("Unit not found"));

        Amenity entity = mapper.toEntity(
            request,
            category,
            feature,
            unit,
            level
        );

        return repository.save(entity);
    }

    @Override
    public Amenity getById(Integer id) {
        return repository.findById(id)
            .orElseThrow(() -> new RuntimeException("Amenity not found"));
    }

    @Override
    public Amenity update(Integer id, AmenityRequest request) {
        Amenity existingAmenity = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Amenity not found"));

        AmenityCategory category = amenityCategoryRepository.findById(request.getAmenityCategoryId())
                .orElseThrow(() -> new RuntimeException("Amenity category not found"));

        Feature feature;
        if (request.getFeatureId() != null) {
            feature = featureRepository.findById(request.getFeatureId())
                    .orElseThrow(() -> new RuntimeException("Feature not found"));
        } else {
            feature = new Feature();
            feature.setFeatureId(UUID.randomUUID());
            feature.setFeatureType("amenity");
            featureRepository.save(feature);
        }

        Unit unit;
        if(request.getUnitId() == null || request.getUnitId() == 0) unit = null;
        else unit = unitRepository.findById(request.getUnitId())
                .orElseThrow(() -> new RuntimeException("Unit not found"));

        Level level = levelRepository.findById(request.getLevelId())
                .orElseThrow(() -> new RuntimeException("Level not found"));

        mapper.updateEntity(
            existingAmenity,
            request,
            category,
            feature,
            unit,
            level);

        return repository.save(existingAmenity);
    }

    @Override
    public void delete(Integer id) {
        Amenity existingAmenity = repository.findById(id)
            .orElseThrow(() -> new RuntimeException("Amenity not found"));
        repository.delete(existingAmenity);
    }


//    Chuẩn hóa QR code để lấy ra
private Integer extractAmenityId(String rawQr) {
    try {
        if (rawQr.contains("qrAmenityId=")) {
            String idStr = rawQr.substring(rawQr.indexOf("qrAmenityId=") + 12).split("&")[0];
            return Integer.parseInt(idStr);
        }
        if (rawQr.startsWith("CTU_QR_LOCATION:")) {
            return Integer.parseInt(rawQr.replace("CTU_QR_LOCATION:", "").trim());
        }
        return Integer.parseInt(rawQr.trim());
    } catch (NumberFormatException e) {
        throw new IllegalArgumentException("Định dạng mã QR không hợp lệ: " + rawQr);
    }
}

    @Override
    public Amenity getQRLocationFeature(String rawQrContent) {
        Integer id = extractAmenityId(rawQrContent);

        Amenity amenity = repository.findById(id)
            .orElseThrow(() ->  new BusinessException(ErrorCode.AMENITY_NOT_FOUND, "Không tìm thấy tiện ích với ID: " + id));

        return amenity;
    }
}
